// ============================================================
// PenAutoWeb Sheet IDE — Edit / formula (edit · autocomplete · formula tip · formula bar) (v3.20.5 · P4)
// ============================================================

import { getActiveSheet, findMergeAt, findSheet, setActiveSheet
} from "../core/table/workbook.js";
import {
    getCellAt, setCellAt
} from "../core/table/sparse.js";
import { makeAddr, parseAddr, parseRange } from "../core/table/addr.js";
import { listFunctions } from "../core/table/formula.js";
import {
  $,
  FN_DESCRIPTIONS,
  clamp,
  esc,
  fbAddr,
  fbValue,
  gridSpacer,
  invalidateFormulaCache,
  state
} from "./sheet.core.js";
import {
  render,
  setSelection
} from "./sheet.render.js";
import {
  markDirty,
  pushHistory
} from "./sheet.history.js";
import { blockIfProtected } from "./sheet.protect.js";
import { H } from "./sheet.hooks.js";

// ============================================================
// EDIT
// ============================================================
function beginEdit(r, c, seedValue = null) {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    if (blockIfProtected("Không thể sửa ô")) return;
    if (r < 0 || r >= s.rows || c < 0 || c >= s.cols) return;
    const m = findMergeAt(s, r, c);
    if (m) {
        try {
            const p = parseRange(m);
            if (p.r1 !== r || p.c1 !== c) return;
        } catch { /* ignore */ }
    }
    const current = getCellAt(s.cells, r, c);
    const value = seedValue != null ? seedValue : (current == null ? "" : String(current));
    // ⭐ v3.104.0 — lưu sheet chứa ô đang sửa: cho phép bấm tab khác để
    //   chèn tham chiếu chéo (Sheet2!A1) mà không làm mất/nhầm chỗ ghi.
    state.editing = { r, c, sheet: s.name, value };
    hideAutocomplete();
    render();
}
/** Sheet gốc của ô đang sửa (fallback: sheet đang active). */
function editingSheet() {
    const ed = state.editing;
    if (!ed) return getActiveSheet(state.workbook);
    return findSheet(state.workbook, ed.sheet) || getActiveSheet(state.workbook);
}
/** true khi vùng nhìn hiện tại KHÁC sheet đang sửa → đang "pick" chéo sheet. */
function isCrossSheetPick() {
    const ed = state.editing;
    return !!(ed && ed.sheet && state.workbook.activeSheet !== ed.sheet);
}
function commitEdit() {
    if (!state.editing) return;
    const { r, c, value } = state.editing;
    const s = editingSheet();
    if (!s) { state.editing = null; return; }
    const cur = getCellAt(s.cells, r, c);
    const curStr = cur == null ? "" : String(cur);
    const backSheet = s.name;
    state.editing = null;
    hideAutocomplete();
    hideFormulaTip();
    clearFxRefs();
    // Quay về sheet chứa ô được sửa (Excel làm vậy sau khi pick tham chiếu).
    if (state.workbook.activeSheet !== backSheet) {
        setActiveSheet(state.workbook, backSheet);
        state.selection.anchor = { r, c };
        state.selection.focus = { r, c };
    }
    if (curStr === value) { render(); return; }
    pushHistory(`Sửa ${makeAddr(r, c)}`);
    setCellAt(s.cells, r, c, coerce(value));
    H.tableAfterEdit?.(s, r, c, value);
    state.copyRange = null;
    invalidateFormulaCache();
    markDirty();
    render();
}
function cancelEdit() {
    const ed = state.editing;
    state.editing = null;
    hideAutocomplete();
    hideFormulaTip();
    clearFxRefs();
    if (ed && ed.sheet && state.workbook.activeSheet !== ed.sheet) {
        setActiveSheet(state.workbook, ed.sheet);
        state.selection.anchor = { r: ed.r, c: ed.c };
        state.selection.focus = { r: ed.r, c: ed.c };
    }
    render();
}
function onEditKey(e) {
    // ⭐ Excel F4: xoay kiểu tham chiếu ô tại con trỏ khi đang sửa công thức.
    if (e.key === "F4") {
        e.preventDefault();
        e.stopPropagation();
        cycleRefInInput(e.target);
        return;
    }
    if (_faVisible) {
        if (e.key === "ArrowDown") {
            e.preventDefault(); e.stopPropagation();
            _faActiveIdx = Math.min(_faActiveIdx + 1, _faItems.length - 1);
            refreshAutocompleteHighlight();
            return;
        }
        if (e.key === "ArrowUp") {
            e.preventDefault(); e.stopPropagation();
            _faActiveIdx = Math.max(_faActiveIdx - 1, 0);
            refreshAutocompleteHighlight();
            return;
        }
        if (e.key === "Tab" || e.key === "Enter") {
            e.preventDefault(); e.stopPropagation();
            applyAutocomplete(_faItems[_faActiveIdx]);
            return;
        }
        if (e.key === "Escape") {
            hideAutocomplete();
        }
    }
    if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        commitEdit();
        const { r, c } = state.selection.focus;
        setSelection(r + (e.shiftKey ? -1 : 1), c);
    } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        cancelEdit();
    } else if (e.key === "Tab") {
        e.preventDefault();
        e.stopPropagation();
        commitEdit();
        const { r, c } = state.selection.focus;
        setSelection(r, c + (e.shiftKey ? -1 : 1));
    }
}
function coerce(s) {
    if (typeof s !== "string") return s;
    const t = s.trim();
    if (t === "") return "";
    if (t.startsWith("=")) return s;
    if (t === "true" || t === "TRUE") return true;
    if (t === "false" || t === "FALSE") return false;
    if (/^-?\d+$/.test(t) && t.length < 16) {
        const n = parseInt(t, 10);
        if (String(n) === t) return n;
    }
    if (/^-?\d+\.\d+$/.test(t)) {
        const n = parseFloat(t);
        if (String(n) === t) return n;
    }
    return s;
}





// ============================================================
// FORMULA AUTOCOMPLETE
// ============================================================
let _faVisible = false;
let _faItems = [];
let _faActiveIdx = 0;
let _faEl = null;
let _faSheets = new Set();   // ⭐ v3.104.0 — tên sheet đang hiển thị trong danh sách gợi ý

function ensureAutocompleteEl() {
    if (_faEl) return _faEl;
    _faEl = document.createElement("div");
    _faEl.className = "formula-autocomplete";
    _faEl.hidden = true;
    document.body.appendChild(_faEl);
    return _faEl;
}
function showAutocomplete(prefix, anchorEl, includeSheets = true) {
    const el = ensureAutocompleteEl();
    const upper = prefix.toUpperCase();
    // ⭐ v3.104.0 — tham chiếu chéo sheet: gợi ý TÊN SHEET trước, rồi tới hàm.
    //   Người dùng gõ "Sheet2" / "Bán" thường đang muốn chèn `Sheet!` hơn là gọi hàm.
    const sheets = includeSheets
        ? state.workbook.sheets
            .filter(s => !s.hidden && !s.isDoc && s.name !== state.workbook.activeSheet
                && String(s.name).toUpperCase().startsWith(upper))
            .map(s => s.name).slice(0, 6)
        : [];
    const fns = listFunctions().filter(f => f.startsWith(upper)).slice(0, 12);
    const items = [...sheets, ...fns];
    if (!items.length || prefix.length === 0) { hideAutocomplete(); return; }
    _faItems = items;
    _faSheets = new Set(sheets);
    _faActiveIdx = 0;
    el.innerHTML = items.map((f, i) => {
        const isSheet = _faSheets.has(f);
        return `
        <div class="fa-item${i === 0 ? " active" : ""}${isSheet ? " fa-sheet" : ""}" data-fn="${esc(f)}">
            <span class="fa-name">${esc(isSheet ? f + "!" : f)}</span>
            <span class="fa-desc">${esc(isSheet ? "Sheet — chèn tham chiếu chéo" : (FN_DESCRIPTIONS[f] || ""))}</span>
        </div>`;
    }).join("");
    el.hidden = false;
    _faVisible = true;
    const rect = anchorEl.getBoundingClientRect();
    el.style.left = rect.left + "px";
    el.style.top = (rect.bottom + 4) + "px";
    el.querySelectorAll(".fa-item").forEach((item) => {
        item.addEventListener("mousedown", (e) => {
            e.preventDefault();
            applyAutocomplete(item.dataset.fn);
        });
    });
}
function hideAutocomplete() {
    if (_faEl) _faEl.hidden = true;
    _faVisible = false;
    _faItems = [];
    _faSheets = new Set();
}
/**
 * Token đang gõ ngay trước con trỏ. Phải tính cả tên sheet tiếng Việt có dấu
 * và có khoảng trắng ("Bán hàng"), nên không dùng [A-Za-z_].
 * @param {string} before
 * @returns {{ text: string, start: number }}
 */
function typingToken(before) {
    const m = before.match(/([\p{L}\p{N}_.][\p{L}\p{N}_. ]*[\p{L}\p{N}_.]|[\p{L}\p{N}_.])$/u);
    return m ? { text: m[1], start: before.length - m[1].length } : { text: "", start: before.length };
}
function applyAutocomplete(fnName) {
    const input = document.activeElement;
    if (!input || !input.matches("input")) { hideAutocomplete(); return; }
    const val = input.value;
    const cursor = input.selectionStart;
    const tok = typingToken(val.slice(0, cursor));
    const isSheet = _faSheets.has(fnName);
    const insert = isSheet ? sheetRefToken(fnName) + "!" : fnName + "(";
    const newVal = val.slice(0, tok.start) + insert + val.slice(cursor);
    input.value = newVal;
    const newPos = tok.start + insert.length;
    input.setSelectionRange(newPos, newPos);
    if (state.editing) state.editing.value = input.value;
    hideAutocomplete();
    updateFormulaTip(input);
    input.focus();
}
function updateAutocompleteFromInput(input) {
    const val = input.value;
    const cursor = input.selectionStart;
    const before = val.slice(0, cursor);
    if (!before.startsWith("=")) { hideAutocomplete(); return; }
    const tok = typingToken(before);
    if (!tok.text) { hideAutocomplete(); return; }
    // Sau dấu `!` thì chuỗi đang là địa chỉ ô, không phải tên sheet nữa.
    const afterBang = before.slice(0, tok.start).endsWith("!");
    showAutocomplete(tok.text, input, !afterBang);
}
function refreshAutocompleteHighlight() {
    if (!_faEl) return;
    _faEl.querySelectorAll(".fa-item").forEach((el, i) => {
        el.classList.toggle("active", i === _faActiveIdx);
    });
}





// ============================================================
// FORMULA TIP + RANGE PICKER — Excel-like
// Tooltip cú pháp VLOOKUP(lookup_value, table_array, …) với đối số
// hiện tại in đậm + click/kéo ô để chèn tham chiếu khi đang gõ "=".




// ============================================================
// Chữ ký hàm: [danh sách đối số] ("[...]" = tùy chọn). Mô tả lấy từ FN_DESCRIPTIONS.
const FN_SIGS = {
    SUM: ["number1", "[number2]", "..."], AVERAGE: ["number1", "[number2]", "..."],
    AVG: ["number1", "[number2]", "..."], MIN: ["number1", "[number2]", "..."],
    MAX: ["number1", "[number2]", "..."], COUNT: ["value1", "[value2]", "..."],
    COUNTA: ["value1", "[value2]", "..."], COUNTBLANK: ["range"],
    COUNTIF: ["range", "criterion"], COUNTIFS: ["criteria_range1", "criterion1", "..."],
    SUMIF: ["range", "criterion", "[sum_range]"], AVERAGEIF: ["range", "criterion", "[average_range]"],
    SUMPRODUCT: ["array1", "[array2]", "..."], MEDIAN: ["number1", "[number2]", "..."],
    MODE: ["number1", "[number2]", "..."], ABS: ["number"], SQRT: ["number"],
    POWER: ["base", "exponent"], ROUND: ["number", "[digits]"],
    ROUNDUP: ["number", "[digits]"], ROUNDDOWN: ["number", "[digits]"],
    INT: ["number"], MOD: ["number", "divisor"], PI: [], GCD: ["number1", "[number2]", "..."],
    LCM: ["number1", "[number2]", "..."], RAND: [],
    LEN: ["text"], UPPER: ["text"], LOWER: ["text"], TRIM: ["text"],
    CONCAT: ["text1", "[text2]", "..."], LEFT: ["text", "[num_chars]"],
    RIGHT: ["text", "[num_chars]"], MID: ["text", "start", "num_chars"],
    FIND: ["find_text", "within_text", "[start]"], SEARCH: ["find_text", "within_text", "[start]"],
    SUBSTITUTE: ["text", "old_text", "new_text"], REPLACE: ["text", "start", "num_chars", "new_text"],
    TEXT: ["value", "format"], VALUE: ["text"], CHAR: ["code"], CODE: ["text"],
    TEXTJOIN: ["delimiter", "ignore_empty", "text1", "..."],
    REGEXMATCH: ["text", "pattern"], REGEXEXTRACT: ["text", "pattern"], REGEXREPLACE: ["text", "pattern", "replacement"],
    IF: ["condition", "then_value", "[else_value]"], IFS: ["condition1", "value1", "..."],
    AND: ["logical1", "[logical2]", "..."], OR: ["logical1", "[logical2]", "..."],
    NOT: ["logical"], XOR: ["logical1", "[logical2]", "..."],
    IFERROR: ["value", "value_if_error"], IFNA: ["value", "value_if_na"],
    ISBLANK: ["value"], ISNUMBER: ["value"], ISTEXT: ["value"], ISLOGICAL: ["value"],
    ISERROR: ["value"], ISERR: ["value"], ISNA: ["value"], NA: [],
    VLOOKUP: ["lookup_value", "table_array", "col_index_num", "[range_lookup]"],
    HLOOKUP: ["lookup_value", "table_array", "row_index_num", "[range_lookup]"],
    INDEX: ["range", "row_num", "[col_num]"], MATCH: ["lookup_value", "lookup_array", "[match_type]"],
    ROW: ["[reference]"], COLUMN: ["[reference]"], ROWS: ["range"], COLS: ["range"],
    TODAY: [], NOW: [], YEAR: ["date"], MONTH: ["date"], DAY: ["date"],
    SEQUENCE: ["rows", "[cols]", "[start]", "[step]"], FILTER: ["range", "include", "[if_empty]"],
    SORT: ["range", "[sort_index]", "[sort_order]"], UNIQUE: ["range", "[by_col]", "[exactly_once]"],
    TRANSPOSE: ["range"], FLATTEN: ["range", "..."], ARRAY_CONSTRAIN: ["range", "num_rows", "num_cols"],
};
function isFormulaLike(v) {
    return typeof v === "string" && /^\s*=/.test(v);
}
// Phân tích hàm đang gõ tại vị trí con trỏ: bỏ qua chuỗi "..." và ngoặc lồng nhau.
function formulaCtxAt(text, cursor) {
    if (!isFormulaLike(text)) return null;
    const stack = [];
    let inStr = false;
    for (let i = 0; i < cursor; i++) {
        const ch = text[i];
        if (inStr) { if (ch === '"') inStr = false; continue; }
        if (ch === '"') { inStr = true; continue; }
        if (ch === "(") {
            const m = text.slice(0, i).match(/([A-Za-z_][A-Za-z0-9_.]*)$/);
            stack.push({ fn: (m ? m[1] : "").toUpperCase(), arg: 0 });
        } else if (ch === ",") {
            if (stack.length) stack[stack.length - 1].arg++;
        } else if (ch === ")") {
            if (stack.length) stack.pop();
        }
    }
    if (!stack.length) return null;
    return stack[stack.length - 1];
}
// Trích mọi tham chiếu ô/vùng trong công thức để tô màu (giới hạn 8, chu kỳ 4 màu).
function extractFormulaRefs(text) {
    const out = [];
    if (!isFormulaLike(text)) return out;
    const stripped = text.replace(/"[^"]*"/g, '""');
    const re = /(?:^|[^A-Za-z0-9_.$])(?:(?:'((?:[^']|'')*)'|([A-Za-z_]\w*))!)?(\$?[A-Za-z]{1,3}\$?\d+)(?::(\$?[A-Za-z]{1,3}\$?\d+))?/g;
    let m;
    while ((m = re.exec(stripped)) && out.length < 8) {
        try {
            const a = m[3].replace(/\$/g, "");
            // v3.104.0 — ghi lại tên sheet (kể cả dạng 'Có dấu cách') để tô đúng sheet
            const sheet = m[1] ? m[1].replace(/''/g, "'") : (m[2] || null);
            if (m[4]) {
                const p = parseRange(a + ":" + m[4].replace(/\$/g, ""));
                out.push({ sheet, r1: p.r1, c1: p.c1, r2: p.r2, c2: p.c2 });
            } else {
                const p = parseAddr(a);
                out.push({ sheet, r1: p.row, c1: p.col, r2: p.row, c2: p.col });
            }
        } catch {}
    }
    return out;
}
// ⭐ Excel F4: xoay kiểu tham chiếu ô tại con trỏ
//   A1 → $A$1 → A$1 → $A1 → A1 (giữ nguyên tiền tố sheet "Sheet1!" nếu có).
function cycleRefAtCursor(text, cursor) {
    if (typeof text !== "string") return null;
    // Không khớp khi tham chiếu nằm trong identifier/function (LOG10, A1B...).
    const re = /(?<![A-Za-z0-9_.$])(?:([A-Za-z_][\w]*)!)?(\$?)([A-Za-z]{1,3})(\$?)(\d+)/g;
    let m, best = null;
    while ((m = re.exec(text))) {
        const start = m.index, end = m.index + m[0].length;
        if (cursor >= start && cursor <= end) { best = m; break; }
        if (end <= cursor) best = m;
        if (start > cursor) break;
    }
    if (!best) return null;
    const sheetPrefix = best[1] ? best[1] + "!" : "";
    const col = best[3], row = best[5];
    let colAbs = best[2] === "$", rowAbs = best[4] === "$";
    if (!colAbs && !rowAbs) { colAbs = true; rowAbs = true; }        // A1  → $A$1
    else if (colAbs && rowAbs) { colAbs = false; rowAbs = true; }    // $A$1 → A$1
    else if (!colAbs && rowAbs) { colAbs = true; rowAbs = false; }   // A$1 → $A1
    else { colAbs = false; rowAbs = false; }                         // $A1 → A1
    const replaced = sheetPrefix + (colAbs ? "$" : "") + col + (rowAbs ? "$" : "") + row;
    const out = text.slice(0, best.index) + replaced + text.slice(best.index + best[0].length);
    return { text: out, cursor: best.index + replaced.length };
}
// Áp dụng xoay tham chiếu lên một input (ô đang sửa hoặc thanh công thức).
function cycleRefInInput(input) {
    if (!input) return false;
    const pos = input.selectionStart ?? input.value.length;
    const res = cycleRefAtCursor(input.value, pos);
    if (!res) return false;
    input.value = res.text;
    if (state.editing) state.editing.value = res.text;
    try { input.setSelectionRange(res.cursor, res.cursor); } catch {}
    updateFormulaTip(input);
    return true;
}
const FX_COLORS = ["ref-highlight-a", "ref-highlight-b", "ref-highlight-c", "ref-highlight-d"];
function fxClassFor(r, c) {
    const refs = state.fxRefs;
    if (!refs?.length) return "";
    const active = state.workbook?.activeSheet || null;
    for (let i = 0; i < refs.length; i++) {
        const t = refs[i];
        if (t.sheet && t.sheet !== active) continue;   // tham chiếu ở sheet khác
        if (r >= t.r1 && r <= t.r2 && c >= t.c1 && c <= t.c2) return FX_COLORS[i % 4];
    }
    return "";
}
let _ftEl = null;
function ensureTipEl() {
    if (_ftEl) return _ftEl;
    _ftEl = document.createElement("div");
    _ftEl.className = "formula-tip";
    _ftEl.hidden = true;
    document.body.appendChild(_ftEl);
    return _ftEl;
}
function hideFormulaTip() {
    if (_ftEl) _ftEl.hidden = true;
}
function clearFxRefs() {
    state.fxRefs = null;
    state.pick = null;
    gridSpacer.querySelectorAll(".pick-preview").forEach(el => el.classList.remove("pick-preview"));
}
function editingInputEl() {
    return gridSpacer.querySelector(".cell.editing input");
}
function updateFormulaTip(input) {
    if (!input || !isFormulaLike(input.value)) { hideFormulaTip(); return; }
    const cursor = input.selectionStart ?? input.value.length;
    const ctx = formulaCtxAt(input.value, cursor);
    if (!ctx || !ctx.fn) { hideFormulaTip(); return; }
    const sig = FN_SIGS[ctx.fn];
    const args = sig || ["…"];
    const idx = Math.min(ctx.arg, args.length - 1);
    const sigHtml = esc(ctx.fn) + "(" + args.map((a, i) =>
        `<b class="${i === idx ? "ft-arg-cur" : "ft-arg"}">${esc(a)}</b>`
    ).join(", ") + ")";
    const desc = esc(FN_DESCRIPTIONS[ctx.fn] || (sig ? "" : "Hàm tự do"));
    const el = ensureTipEl();
    el.innerHTML = `<div class="ft-sig">${sigHtml}</div>`
        + (desc ? `<div class="ft-desc">${desc}</div>` : "")
        + `<div class="ft-hint">Click/kéo ô để chèn tham chiếu · Tab chọn gợi ý · Esc hủy</div>`;
    el.hidden = false;
    const rect = input.getBoundingClientRect();
    el.style.left = clamp(rect.left, 4, window.innerWidth - 340) + "px";
    el.style.top = (rect.bottom + 4) + "px";
    state.fxRefs = extractFormulaRefs(input.value);
    paintFxRefs();
}
function paintFxRefs() {
    gridSpacer.querySelectorAll(".cell").forEach(el => {
        // Giữ class selected/in-selection, chỉ cập nhật màu tham chiếu công thức
        el.classList.remove("ref-highlight-a", "ref-highlight-b", "ref-highlight-c", "ref-highlight-d");
        if (!state.fxRefs?.length) return;
        const r = +el.dataset.r, c = +el.dataset.c;
        const cls = fxClassFor(r, c);
        if (cls) el.classList.add(cls);
    });
}
function paintPickPreview() {
    gridSpacer.querySelectorAll(".pick-preview").forEach(el => el.classList.remove("pick-preview"));
    const pk = state.pick;
    if (!pk) return;
    const r1 = Math.min(pk.anchor.r, pk.focus.r), r2 = Math.max(pk.anchor.r, pk.focus.r);
    const c1 = Math.min(pk.anchor.c, pk.focus.c), c2 = Math.max(pk.anchor.c, pk.focus.c);
    gridSpacer.querySelectorAll(".cell").forEach(el => {
        const r = +el.dataset.r, c = +el.dataset.c;
        if (r >= r1 && r <= r2 && c >= c1 && c <= c2) el.classList.add("pick-preview");
    });
}
/** Tên sheet an toàn trong công thức: bọc nháy đơn khi cần (Excel 2021). */
function sheetRefToken(name) {
    const s = String(name ?? "");
    return /^[A-Za-z_][A-Za-z0-9_.]*$/.test(s) ? s : `'${s.replace(/'/g, "''")}'`;
}
function refLabel(r1, c1, r2, c2) {
    const a = makeAddr(r1, c1);
    const base = (r1 === r2 && c1 === c2) ? a : `${a}:${makeAddr(r2, c2)}`;
    // ⭐ v3.104.0 — pick ở sheet khác ô đang sửa → tham chiếu phải mang tên sheet
    if (isCrossSheetPick()) return `${sheetRefToken(state.workbook.activeSheet)}!${base}`;
    return base;
}
// Chèn/thay tham chiếu tại con trỏ (Excel point-mode): kéo để mở rộng vùng.
function pickInsertRef(input, kind, r1, c1, r2, c2) {
    const label = refLabel(r1, c1, r2, c2);
    const val = input.value;
    const pk = state.pick;
    if (pk && pk.input === input && pk.replace != null) {
        const { start, end } = pk.replace;
        input.value = val.slice(0, start) + label + val.slice(end);
        pk.replace = { start, end: start + label.length };
        input.setSelectionRange(start + label.length, start + label.length);
    } else {
        const pos = input.selectionStart ?? val.length;
        const before = val.slice(0, pos);
        const m = before.match(/(\$?[A-Za-z]{1,3}\$?\d+(?::\$?[A-Za-z]{1,3}\$?\d+)?|(?:'[^']*'|[A-Za-z_][\w]*)![^(),\s]*)$/);
        if (m && /[$\d:!:]/.test(m[1])) {
            const start = pos - m[1].length;
            input.value = val.slice(0, start) + label + val.slice(pos);
            state.pick.replace = { start, end: start + label.length };
            input.setSelectionRange(start + label.length, start + label.length);
        } else {
            input.value = val.slice(0, pos) + label + val.slice(pos);
            state.pick.replace = { start: pos, end: pos + label.length };
            input.setSelectionRange(pos + label.length, pos + label.length);
        }
        state.pick.input = input;
    }
    if (kind === "cell") state.editing.value = input.value;
    state.pick.cells = { r1, c1, r2, c2 };
    updateFormulaTip(input);
    input.focus({ preventScroll: true });
}





// ============================================================
// FORMULA BAR + AUTOCOMPLETE
// ============================================================
// ⭐ v3.110.0 — ô mà nội dung thanh công thức đang đại diện. Chốt lúc focus để
// Enter / blur không ghi nhầm sang ô mới sau khi con trỏ đã dời xuống.
let _fbCell = null;

function renderFormulaBar(force = false) {
    const { focus } = state.selection;
    const s = getActiveSheet(state.workbook);
    if (!s) return;
    // ⭐ Không ghi đè khi người dùng đang gõ ở Name Box / thanh công thức.
    const active = typeof document !== "undefined" ? document.activeElement : null;
    if (active !== fbAddr) fbAddr.value = makeAddr(focus.r, focus.c);
    if (state.editing) {
        // ⭐ v3.104.0 — đang sửa (kể cả khi vùng nhìn ở sheet khác để pick
        //   tham chiếu chéo) thì thanh công thức hiển thị nháp, không phải ô dưới con trỏ.
        if (force || (active !== fbValue && active !== editingInputEl())) {
            fbValue.value = String(state.editing.value ?? "");
        }
    } else {
        const v = getCellAt(s.cells, focus.r, focus.c);
        if (force || active !== fbValue) fbValue.value = v == null ? "" : String(v);
    }
    fbValue.disabled = !!s.isDoc;
    if (s.isDoc) showFormulaBarActions(false);
}

// ⭐ Excel: nút X (hủy) / check (nhập) chỉ hiện khi đang sửa thanh công thức.
function showFormulaBarActions(on) {
    const cancel = $("fbCancel");
    const enter = $("fbEnter");
    if (cancel) cancel.hidden = !on;
    if (enter) enter.hidden = !on;
}

/** Ô đích của thanh công thức: chốt lúc focus, fallback ô đang chọn. */
function fbCell() {
    return _fbCell || { r: state.selection.focus.r, c: state.selection.focus.c };
}

function commitFormulaBar() {
    // ⭐ v3.104.0 — khi nháp công thức đang mở ở ô thuộc sheet khác (đang
    //   pick tham chiếu chéo), nút Enter phải ghi về Ô GỐC, không phải ô
    //   đang trỏ trên sheet hiện tại.
    if (state.editing) {
        commitEdit();
        _fbCell = null;
        renderFormulaBar(true);
        return;
    }
    if (blockIfProtected("Không thể sửa công thức")) { cancelFormulaBar(); return; }
    // ⭐ v3.110.0 — ghi vào ô ĐÃ CHỐT lúc bắt đầu sửa (không phải ô đang chọn:
    //   Enter cũ dời con trỏ xuống rồi blur lại ghi tiếp công thức vào ô mới).
    const t = fbCell();
    _fbCell = null;
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const cur = getCellAt(s.cells, t.r, t.c);
    const curStr = cur == null ? "" : String(cur);
    if (curStr !== fbValue.value) {
        pushHistory(`Formula bar ${makeAddr(t.r, t.c)}`);
        setCellAt(s.cells, t.r, t.c, coerce(fbValue.value));
        invalidateFormulaCache();
        markDirty();
    }
    hideFormulaTip();
    clearFxRefs();
    hideAutocomplete();
    showFormulaBarActions(false);
    setSelection(t.r + 1, t.c);
    render();
    renderFormulaBar(true);
}

function cancelFormulaBar() {
    _fbCell = null;
    if (state.editing) {
        cancelEdit();
        renderFormulaBar(true);
        return;
    }
    hideFormulaTip();
    hideAutocomplete();
    clearFxRefs();
    showFormulaBarActions(false);
    renderFormulaBar(true);
}
function onFbFocus() {
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    // ⭐ v3.110.0 — chốt ô đích ngay khi vào thanh công thức.
    _fbCell = { r: state.selection.focus.r, c: state.selection.focus.c };
    showFormulaBarActions(true);
}
function onFbInput() {
    // ⭐ v3.104.0 — khi nháp công thức mở (đang pick ô ở sheet khác, bàn phím
    //   nằm ở thanh công thức), bản sao nháp phải theo dõi input.
    if (state.editing) state.editing.value = fbValue.value;
    if (!_fbCell) _fbCell = { r: state.selection.focus.r, c: state.selection.focus.c };
    updateAutocompleteFromInput(fbValue);
    updateFormulaTip(fbValue);
}
function onFbBlur() {
    showFormulaBarActions(false);
    hideFormulaTip();
    // ⭐ v3.104.0 — đang pick ô ở sheet khác: nháp thuộc Ô GỐC (state.editing),
    //   tuyệt đối không ghi xuống ô đang trỏ trên sheet hiện tại.
    if (state.editing) return;
    // ⭐ v3.110.0 — Enter/Esc đã chốt xong (_fbCell = null) thì blur KHÔNG ghi
    //   lại; nếu còn _fbCell, ghi về đúng ô bắt đầu sửa (Excel: chuyển ô bằng
    //   chuột vẫn nhập vào ô gốc), không phải ô đang chọn.
    const t = _fbCell;
    _fbCell = null;
    if (!t) { renderFormulaBar(true); return; }
    const s = getActiveSheet(state.workbook);
    if (!s || s.isDoc) return;
    const cur = getCellAt(s.cells, t.r, t.c);
    const curStr = cur == null ? "" : String(cur);
    if (curStr !== fbValue.value) {
        pushHistory(`Formula bar ${makeAddr(t.r, t.c)}`);
        setCellAt(s.cells, t.r, t.c, coerce(fbValue.value));
        invalidateFormulaCache();
        markDirty();
        render();
    }
    renderFormulaBar(true);
}
fbValue.addEventListener("focus", onFbFocus);
fbValue.addEventListener("input", onFbInput);
fbValue.addEventListener("keyup", () => updateFormulaTip(fbValue));
fbValue.addEventListener("click", () => updateFormulaTip(fbValue));
fbValue.addEventListener("keydown", (e) => {
    // ⭐ Excel F4: xoay kiểu tham chiếu khi sửa từ thanh công thức.
    if (e.key === "F4") {
        e.preventDefault();
        e.stopPropagation();
        cycleRefInInput(fbValue);
        return;
    }
    if (_faVisible) {
        if (e.key === "ArrowDown") {
            e.preventDefault(); e.stopPropagation();
            _faActiveIdx = Math.min(_faActiveIdx + 1, _faItems.length - 1);
            refreshAutocompleteHighlight();
            return;
        }
        if (e.key === "ArrowUp") {
            e.preventDefault(); e.stopPropagation();
            _faActiveIdx = Math.max(_faActiveIdx - 1, 0);
            refreshAutocompleteHighlight();
            return;
        }
        if (e.key === "Tab" || e.key === "Enter") {
            e.preventDefault(); e.stopPropagation();
            applyAutocomplete(_faItems[_faActiveIdx]);
            return;
        }
        if (e.key === "Escape") hideAutocomplete();
    }
    if (e.key === "Enter") {
        e.preventDefault();
        commitFormulaBar();
    } else if (e.key === "Escape") {
        cancelFormulaBar();
        fbValue.blur();
    }
});
fbValue.addEventListener("blur", onFbBlur);

// ⭐ Excel: X hủy · check nhập (mousedown preventDefault để không mất focus trước click).
const fbCancelBtn = $("fbCancel");
if (fbCancelBtn) {
    fbCancelBtn.addEventListener("mousedown", (e) => e.preventDefault());
    fbCancelBtn.addEventListener("click", cancelFormulaBar);
}
const fbEnterBtn = $("fbEnter");
if (fbEnterBtn) {
    fbEnterBtn.addEventListener("mousedown", (e) => e.preventDefault());
    fbEnterBtn.addEventListener("click", commitFormulaBar);
}





// ============================================================
// EXPORTS
// ============================================================
export {
  beginEdit,
  commitEdit,
  cancelEdit,
  onEditKey,
  coerce,
  _faVisible,
  _faItems,
  _faSheets,
  _faActiveIdx,
  _faEl,
  ensureAutocompleteEl,
  showAutocomplete,
  hideAutocomplete,
  applyAutocomplete,
  updateAutocompleteFromInput,
  refreshAutocompleteHighlight,
  FN_SIGS,
  isFormulaLike,
  formulaCtxAt,
  extractFormulaRefs,
  cycleRefAtCursor,
  cycleRefInInput,
  FX_COLORS,
  fxClassFor,
  _ftEl,
  ensureTipEl,
  hideFormulaTip,
  clearFxRefs,
  editingInputEl,
  isCrossSheetPick,
  sheetRefToken,
  updateFormulaTip,
  paintFxRefs,
  paintPickPreview,
  refLabel,
  pickInsertRef,
  renderFormulaBar,
  commitFormulaBar,
  cancelFormulaBar,
  onFbFocus,
  onFbInput,
  onFbBlur
};
