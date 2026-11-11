// ============================================================
// Formula Engine
// ⭐ v3.18.0 — MASTER UPGRADE
//   · parseCached() — LRU AST cache (1500), dùng chung evaluate + depgraph
//   · Freeze AST nodes — chống mutate
//   · Giữ 100% API: FERR, evaluateFormula, parseFormula, listFunctions,
//     extractDependencies, isErrTolerant + toàn bộ 100+ formula library
// ============================================================

import { LIMITS } from "../../shared/constants.js";

export const FERR = Object.freeze({
  NAME:     "#NAME?",
  REF:      "#REF!",
  VALUE:    "#VALUE!",
  DIV:      "#DIV/0!",
  NUM:      "#NUM!",
  NULL:     "#NULL!",
  NA:       "#N/A",
  PARSE:    "#PARSE!",
  CIRCULAR: "#CIRCULAR!"
});

/** @type {Set<string>} */
const _ERR_SET = new Set(Object.values(FERR));

export function isError(v) {
  return typeof v === "string" && _ERR_SET.has(v);
}

export function isFormula(v) {
  return typeof v === "string" && v.length > 1 && v.charCodeAt(0) === 61;
}

export function isErr(v) {
  return typeof v === "string" && _ERR_SET.has(v);
}

// ============================================================
// LRU AST CACHE (private)
// ============================================================
class LRU {
  constructor(max) {
    this.max = Math.max(1, max);
    this._map = new Map();
  }
  get(k) {
    if (!this._map.has(k)) return undefined;
    const v = this._map.get(k);
    this._map.delete(k);
    this._map.set(k, v);
    return v;
  }
  set(k, v) {
    if (this._map.has(k)) this._map.delete(k);
    this._map.set(k, v);
    if (this._map.size > this.max) {
      const firstKey = this._map.keys().next().value;
      this._map.delete(firstKey);
    }
  }
  has(k) { return this._map.has(k); }
  clear() { this._map.clear(); }
  get size() { return this._map.size; }
}

const _astCache = new LRU(LIMITS.FORMULA_AST_CACHE);

// ============================================================
// TOKENIZER
// ============================================================
const T = {
  NUM:    "num",
  STR:    "str",
  IDENT:  "ident",
  QIDENT: "qident",   // 'My Sheet' — tên sheet có khoảng trắng/ký tự đặc biệt
  REF:    "ref",
  OP:     "op",
  LP:     "(",
  RP:     ")",
  COMMA:  ",",
  COLON:  ":",
  SEMI:   ";",
  BANG:   "!",
  ERR:    "err",
  LBRACK: "[",
  RBRACK: "]",
  EOF:    "eof"
};

function tokenize(expr) {
  const out = [];
  let i = 0;
  const n = expr.length;
  while (i < n) {
    const ch = expr[i];
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") { i++; continue; }
    if (ch >= "0" && ch <= "9" || (ch === "." && expr[i+1] >= "0" && expr[i+1] <= "9")) {
      let j = i;
      while (j < n && ((expr[j] >= "0" && expr[j] <= "9") || expr[j] === ".")) j++;
      if (expr[j] === "E" || expr[j] === "e") {
        j++;
        if (expr[j] === "+" || expr[j] === "-") j++;
        while (j < n && expr[j] >= "0" && expr[j] <= "9") j++;
      }
      out.push({ type: T.NUM, value: Number(expr.slice(i, j)) });
      i = j; continue;
    }
    if (ch === "'") {
      // ⭐ v3.104.0 — tên sheet bọc nháy đơn: 'Bán hàng'!A1 ('' = nháy lồng)
      let j = i + 1, s = "";
      while (j < n) {
        if (expr[j] === "'" && expr[j+1] === "'") { s += "'"; j += 2; continue; }
        if (expr[j] === "'") { j++; break; }
        s += expr[j++];
      }
      out.push({ type: T.QIDENT, value: s, at: i });
      i = j; continue;
    }
    if (ch === "\"") {
      let j = i + 1, s = "";
      while (j < n) {
        if (expr[j] === "\"" && expr[j+1] === "\"") { s += "\""; j += 2; continue; }
        if (expr[j] === "\"") { j++; break; }
        s += expr[j++];
      }
      out.push({ type: T.STR, value: s });
      i = j; continue;
    }
    const two = expr.substr(i, 2);
    if (two === "<=" || two === ">=" || two === "<>" || two === "!=" || two === "==" || two === "&&" || two === "||") {
      out.push({ type: T.OP, value: two === "!=" ? "<>" : two });
      i += 2; continue;
    }
    if ("+-*/^%<>=&|".includes(ch)) {
      out.push({ type: T.OP, value: ch });
      i++; continue;
    }
    if (ch === "(") { out.push({ type: T.LP });    i++; continue; }
    if (ch === ")") { out.push({ type: T.RP });    i++; continue; }
    if (ch === ",") { out.push({ type: T.COMMA }); i++; continue; }
    if (ch === ";") { out.push({ type: T.SEMI });  i++; continue; }
    if (ch === ":") { out.push({ type: T.COLON }); i++; continue; }
    if (ch === "!") { out.push({ type: T.BANG });  i++; continue; }
    if (ch === "[") { out.push({ type: T.LBRACK }); i++; continue; }
    if (ch === "]") { out.push({ type: T.RBRACK }); i++; continue; }
    if (/[A-Za-z_\u00C0-\u024F$]/.test(ch)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_\u00C0-\u024F.$]/.test(expr[j])) j++;
      const raw = expr.slice(i, j);
      const refMatch = raw.match(/^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/);
      if (refMatch) {
        out.push({
          type: T.REF,
          value: raw,
          absCol: refMatch[1] === "$",
          absRow: refMatch[3] === "$",
          at: i
        });
        i = j; continue;
      }
      out.push({ type: T.IDENT, value: raw, at: i });
      i = j; continue;
    }
    // ⭐ v3.106: error literal trong công thức (=#REF!, =IFERROR(A1,#N/A)…)
    if (ch === "#") {
      const em = /^#(NAME\?|REF!|VALUE!|DIV\/0!|NUM!|NULL!|N\/A|PARSE!|CIRCULAR!)/.exec(expr.slice(i));
      if (em) { out.push({ type: T.ERR, value: em[0] }); i += em[0].length; continue; }
    }
    throw new Error(FERR.PARSE + " at " + i);
  }
  out.push({ type: T.EOF });
  return out;
}

// ============================================================
// PARSER — Pratt
// ============================================================
function parse(expr) {
  const tokens = tokenize(expr);
  let pos = 0;
  const peek = (off = 0) => tokens[pos + off];
  const eat = () => tokens[pos++];
  const expect = (type) => {
    const t = eat();
    if (t.type !== type) throw new Error(FERR.PARSE + ": expected " + type);
    return t;
  };

  const BP = {
    "||": 10, "&&": 20,
    "=": 30, "<>": 30, "<": 30, ">": 30, "<=": 30, ">=": 30,
    "&": 40,
    "+": 50, "-": 50,
    "*": 60, "/": 60, "%": 60,
    "^": 70
  };

  function parsePrefix() {
    const t = peek();
    if (t.type === T.OP && (t.value === "-" || t.value === "+")) {
      eat();
      const arg = parsePrefix();
      return { type: "un", op: t.value, arg };
    }
    const base = parsePrimary();
    // ⭐ v3.104.0 — `!` nối tiếp BIẾN CẾ bất kỳ đều là tên sheet:
    //   Sheet2!A1 · 'Bán hàng'!A1 · S2!A1 (S2 vốn bị tokenize thành REF).
    if (peek().type === T.BANG) return parseSheetQualified(base);
    return base;
  }

  /** @param {{type:string, value:string}} base tên sheet (ref/ident đã parse) */
  function parseSheetQualified(base) {
    if (base.type !== "ref" && base.type !== "ident") {
      throw new Error(FERR.PARSE + ": expected sheet name before !");
    }
    eat(); // BANG
    const name = base.value;
    const next = peek();
    if (next.type === T.REF) {
      eat();
      return {
        type: "ref",
        value: next.value,
        sheet: name,
        absCol: next.absCol,
        absRow: next.absRow
      };
    }
    if (next.type === T.IDENT || next.type === T.QIDENT) {
      eat();
      const refMatch = next.value.match(/^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/);
      if (refMatch) {
        return {
          type: "ref",
          value: next.value,
          sheet: name,
          absCol: refMatch[1] === "$",
          absRow: refMatch[3] === "$"
        };
      }
      return { type: "ident", value: next.value, sheet: name };
    }
    // ⭐ v3.109.0 — toàn hàng có tên sheet: Sheet2!3:5
    if (next.type === T.NUM) {
      const n = Number(next.value);
      if (Number.isInteger(n) && n >= 1) {
        eat();
        return { type: "rowref", sheet: name, row: n - 1 };
      }
    }
    throw new Error(FERR.PARSE + ": expected ref after !");
  }

  function parsePrimary() {
    const t = peek();
    if (t.type === T.LP) {
      eat();
      const e = parseExpr(0);
      expect(T.RP);
      return e;
    }
    if (t.type === T.LBRACK) {
      eat();
      const rows = [];
      let current = [];
      if (peek().type !== T.RBRACK) {
        current.push(parseExpr(0));
        while (peek().type === T.COMMA || peek().type === T.SEMI) {
          const sep = eat();
          if (sep.type === T.SEMI) {
            rows.push(current); current = [];
          }
          current.push(parseExpr(0));
        }
      }
      rows.push(current);
      expect(T.RBRACK);
      return { type: "array", rows };
    }
    if (t.type === T.NUM) { eat(); return { type: "num", value: t.value }; }
    if (t.type === T.STR) { eat(); return { type: "str", value: t.value }; }
    if (t.type === T.ERR) { eat(); return { type: "err", value: t.value }; }
    if (t.type === T.REF) {
      eat();
      return {
        type: "ref",
        value: t.value,
        sheet: null,
        absCol: t.absCol,
        absRow: t.absRow
      };
    }
    if (t.type === T.QIDENT) {
      // tên sheet có khoảng trắng → dùng làm định danh (parsePrefix sẽ
      // gặp `!` ngay sau đó và chuyển thành ref qualified)
      eat();
      return { type: "ident", value: t.value, sheet: null, quoted: true };
    }
    if (t.type === T.IDENT) {
      eat();
      const name = t.value;
      if (name === "TRUE")  return { type: "bool", value: true };
      if (name === "FALSE") return { type: "bool", value: false };
      if (peek().type === T.LP) {
        eat();
        const args = [];
        if (peek().type !== T.RP) {
          args.push(parseExpr(0));
          while (peek().type === T.COMMA || peek().type === T.SEMI) {
            eat();
            if (peek().type === T.RP) break;
            args.push(parseExpr(0));
          }
        }
        expect(T.RP);
        return { type: "call", name: name.toUpperCase(), args };
      }
      return { type: "ident", value: name, sheet: null };
    }
    throw new Error(FERR.PARSE + ": unexpected " + t.type);
  }

  function parseInfix(left, minBP) {
    while (true) {
      const t = peek();
      if (t.type === T.COLON) {
        if (50 < minBP) break;
        eat();
        const right = parsePrefix();
        // ⭐ v3.104.0 — tham chiếu 3-D của Excel: Sheet1:Sheet3!A1 (:A2)
        if (right.type === "ref" && right.sheet &&
            left.type === "ident" && !left.sheet) {
          left = {
            type: "range3d",
            fromSheet: left.value, toSheet: right.sheet,
            addr: right.value, addr2: null,
            absCol: right.absCol, absRow: right.absRow
          };
          continue;
        }
        if (left.type === "range3d" && !left.addr2 &&
            right.type === "ref" && !right.sheet) {
          left = {
            type: "range3d",
            fromSheet: left.fromSheet, toSheet: left.toSheet,
            addr: left.addr, addr2: right.value,
            absCol: left.absCol, absRow: left.absRow
          };
          continue;
        }
        left = { type: "range", from: left, to: right };
        continue;
      }
      if (t.type !== T.OP) break;
      const bp = BP[t.value];
      if (bp == null || bp < minBP) break;
      eat();
      const right = parseInfix(parsePrefix(), bp + 1);
      left = { type: "bin", op: t.value, left, right };
    }
    return left;
  }

  function parseExpr(minBP) {
    return parseInfix(parsePrefix(), minBP);
  }

  const ast = parseExpr(0);
  if (peek().type !== T.EOF) throw new Error(FERR.PARSE + ": trailing token");
  return ast;
}

// ============================================================
// FREEZE AST (chống mutate)
// ============================================================
function freezeNode(node) {
  if (node === null || typeof node !== "object") return node;
  if (Array.isArray(node)) {
    for (const item of node) freezeNode(item);
  } else {
    for (const k of Object.keys(node)) freezeNode(node[k]);
  }
  return Object.freeze(node);
}

// ============================================================
// PUBLIC — parseCached / parseFormula
// ============================================================
export function parseFormula(expr) {
  return parse(expr);
}

export function parseCached(expr) {
  const cached = _astCache.get(expr);
  if (cached) return cached;
  const ast = freezeNode(parse(expr));
  _astCache.set(expr, ast);
  return ast;
}

export function clearFormulaAstCache() {
  _astCache.clear();
}

export function getFormulaCacheSize() {
  return _astCache.size;
}

// ============================================================
// ADDR helpers (internal)
// ============================================================
function colToNumInternal(s) {
  let n = 0;
  for (const ch of s.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function parseRefInternal(ref) {
  const m = String(ref).match(/^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/);
  if (!m) return null;
  return {
    absCol: m[1] === "$",
    col: colToNumInternal(m[2]),
    absRow: m[3] === "$",
    row: Number(m[4]) - 1
  };
}

// ⭐ v3.109.0 — tham chiếu TOÀN CỘT (A:A) / TOÀN HÀNG (1:1)
const WHOLE_COL_ROWS = 1048576; // Excel max rows
const WHOLE_ROW_COLS = 16384;   // Excel max cols (XFD)

/** "$B" / "B" → { absCol, col } — null nếu không phải tên cột trần. */
function parseColInternal(s) {
  const m = String(s).match(/^(\$?)([A-Za-z]{1,3})$/);
  if (!m) return null;
  return { absCol: m[1] === "$", col: colToNumInternal(m[2]) };
}

/** "$3" / "3" → { absRow, row } — null nếu không phải số hàng 1-based. */
function parseRowInternal(s) {
  const m = String(s).match(/^(\$?)(\d+)$/);
  if (!m) return null;
  const n = Number(m[2]);
  if (!Number.isInteger(n) || n < 1) return null;
  return { absRow: m[1] === "$", row: n - 1 };
}

/** Đầu mút của range: cell (A1) · col (A) · row (1). */
/**
 * @typedef {{ kind: "cell", row: number, col: number, absRow: boolean, absCol: boolean }
 *   | { kind: "row", row: number, absRow: boolean }
 *   | { kind: "col", col: number, absCol: boolean }} RangeEndpoint
 */

/**
 * @param {any} node
 * @returns {RangeEndpoint|null}
 */
function rangeEndpoint(node) {
  if (!node) return null;
  if (node.type === "ref") {
    const p = parseRefInternal(node.value);
    return p ? { kind: "cell", ...p } : null;
  }
  if (node.type === "rowref") {
    return { kind: "row", row: node.row, absRow: !!node.absRow };
  }
  if (node.type === "num") {
    const r = parseRowInternal(String(node.value));
    return r ? { kind: "row", ...r } : null;
  }
  if (node.type === "ident") {
    const c = parseColInternal(node.value);
    if (c) return { kind: "col", ...c };
    const r = parseRowInternal(node.value);
    if (r) return { kind: "row", ...r };
  }
  return null;
}

/** Kích thước sheet đang dùng — nguồn cho biên của A:A / 1:1. */
function sheetBounds(ctx, sheet) {
  const b = typeof ctx.getSheetBounds === "function" ? ctx.getSheetBounds(sheet) : null;
  return {
    rows: Math.max(1, Number(b && b.rows) || 0),
    cols: Math.max(1, Number(b && b.cols) || 0)
  };
}

// ============================================================
// EVAL — AST → value
// ============================================================
function evalNode(node, ctx) {
  if (!node) return FERR.PARSE;
  switch (node.type) {
    case "num":  return node.value;
    case "str":  return node.value;
    case "bool": return node.value;
    case "err":  return node.value;
    case "un": {
      const v = evalNode(node.arg, ctx);
      if (isError(v)) return v;
      if (node.op === "-") return -toNum(v);
      if (node.op === "+") return +toNum(v);
      return v;
    }
    case "bin": {
      const l = evalNode(node.left, ctx);
      const r = evalNode(node.right, ctx);
      if (isError(l)) return l;
      if (isError(r)) return r;
      switch (node.op) {
        case "+":  return toNum(l) + toNum(r);
        case "-":  return toNum(l) - toNum(r);
        case "*":  return toNum(l) * toNum(r);
        case "/":  { const d = toNum(r); return d === 0 ? FERR.DIV : toNum(l) / d; }
        case "%":  { const d = toNum(r); return d === 0 ? FERR.DIV : toNum(l) % d; }
        case "^":  return Math.pow(toNum(l), toNum(r));
        case "&":  return toStr(l) + toStr(r);
        case "=": case "==": return eq(l, r);
        case "<>": case "!=": return !eq(l, r);
        case "<":  return lt(l, r);
        case "<=": return lt(l, r) || eq(l, r);
        case ">":  return lt(r, l);
        case ">=": return lt(r, l) || eq(l, r);
        case "&&": return !!l && !!r;
        case "||": return !!l || !!r;
      }
      return FERR.PARSE;
    }
    case "range": {
      const a = node.from, b = node.to;
      // Sheet khác nhau ở hai vế → khối 3-D qua các sheet (chỉ với A1 thật).
      if (a.type === "ref" && b.type === "ref" &&
          a.sheet && b.sheet && a.sheet !== b.sheet) {
        return evalRange3d(a.sheet, b.sheet, a.value, b.value, ctx);
      }
      const ea = rangeEndpoint(a);
      const eb = rangeEndpoint(b);
      if (!ea || !eb) return FERR.VALUE;
      const sheet = a.sheet || b.sheet || null;
      if (ea.kind === "cell" && eb.kind === "cell") {
        const r1 = Math.min(ea.row, eb.row);
        const r2 = Math.max(ea.row, eb.row);
        const c1 = Math.min(ea.col, eb.col);
        const c2 = Math.max(ea.col, eb.col);
        return { __range: true, sheet, r1, c1, r2, c2 };
      }
      // ⭐ v3.109.0 — A:B / $A:$B / Sheet2!A:B · 1:1 / Sheet2!1:3
      // Excel cho toàn cột/toàn hàng; engine giới hạn theo kích thước sheet
      // đang dùng (không lặp 1.048.576 hàng).
      const bnd = sheetBounds(ctx, sheet);
      if (ea.kind === "col" && eb.kind === "col") {
        return {
          __range: true, sheet,
          r1: 0, r2: bnd.rows - 1,
          c1: Math.min(ea.col, eb.col), c2: Math.max(ea.col, eb.col)
        };
      }
      if (ea.kind === "row" && eb.kind === "row") {
        return {
          __range: true, sheet,
          r1: Math.min(ea.row, eb.row), r2: Math.max(ea.row, eb.row),
          c1: 0, c2: bnd.cols - 1
        };
      }
      return FERR.VALUE;
    }
    case "range3d":
      return evalRange3d(node.fromSheet, node.toSheet, node.addr, node.addr2 || node.addr, ctx);
    case "ref": {
      const p = parseRefInternal(node.value);
      if (!p) return FERR.REF;
      return ctx.getCell(p.row, p.col, node.sheet);
    }
    case "ident": {
      const val = ctx.getNamedRange(node.value);
      if (val === undefined) return FERR.NAME;
      if (Array.isArray(val)) {
        if (val.length === 1 && val[0].length === 1) return val[0][0];
        return {
          __range: true, sheet: null,
          r1: 0, c1: 0,
          r2: val.length - 1,
          c2: (val[0]?.length || 1) - 1,
          __data: val
        };
      }
      return val;
    }
    case "array": {
      const rows = node.rows.map(row => row.map(n => evalNode(n, ctx)));
      return {
        __range: true, sheet: null,
        r1: 0, c1: 0,
        r2: rows.length - 1,
        c2: Math.max(0, ...rows.map(r => r.length)) - 1,
        __data: rows
      };
    }
    case "call": {
      const fn = FN[node.name];
      if (!fn) return FERR.NAME;
      const args = node.args.map(a => evalNode(a, ctx));
      return fn(args, ctx);
    }
  }
  return FERR.PARSE;
}

function toNum(v) {
  if (v == null || v === "") return 0;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "number") return v;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function toStr(v) {
  if (v == null) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  return String(v);
}

function eq(a, b) {
  if (typeof a === "string" && typeof b === "string") {
    return a.toLowerCase() === b.toLowerCase();
  }
  return a === b;
}

function lt(a, b) {
  if (typeof a === "number" && typeof b === "number") return a < b;
  return toStr(a).toLowerCase() < toStr(b).toLowerCase();
}

// ============================================================
// 3-D REFERENCE — Excel: SUM(Sheet1:Sheet3!A1:A2)
// ============================================================
/** Danh sách sheet từ → to theo thứ tự workbook (rỗng nếu không có metadata). */
function sheetBlockNames(ctx, fromSheet, toSheet) {
  const names = typeof ctx.getSheetNames === "function" ? ctx.getSheetNames() : null;
  if (!Array.isArray(names) || names.length === 0) return null;
  const upper = names.map(n => String(n).toUpperCase());
  let i = upper.indexOf(String(fromSheet).toUpperCase());
  let j = upper.indexOf(String(toSheet).toUpperCase());
  if (i < 0 || j < 0) return null;
  if (i > j) { const t = i; i = j; j = t; }
  return names.slice(i, j + 1);
}

function evalRange3d(fromSheet, toSheet, addrA, addrB, ctx) {
  const names = sheetBlockNames(ctx, fromSheet, toSheet);
  if (!names) return FERR.REF;
  const fa = parseRefInternal(addrA);
  const fb = parseRefInternal(addrB || addrA);
  if (!fa || !fb) return FERR.REF;
  const r1 = Math.min(fa.row, fb.row), r2 = Math.max(fa.row, fb.row);
  const c1 = Math.min(fa.col, fb.col), c2 = Math.max(fa.col, fb.col);
  const data = [];
  for (const nm of names) {
    for (let i = r1; i <= r2; i++) {
      const row = [];
      for (let j = c1; j <= c2; j++) row.push(ctx.getCell(i, j, nm));
      data.push(row);
    }
  }
  // Dùng như MỘT giá trị (=S1:S3!A1): Excel trả ô tương ứng trên sheet CUỐI khối.
  const scalar = data.length ? data[data.length - 1][0] : "";
  const out = {
    __range: true, __range3d: true, sheets: names, sheet: null, r1, c1, r2, c2,
    __data: data
  };
  Object.defineProperty(out, "valueOf", { value: () => scalar, enumerable: false });
  // "&" và các ép kiểu chuỗi dùng String() → phải ra giá trị, không "[object Object]"
  Object.defineProperty(out, "toString", { value: () => String(scalar), enumerable: false });
  return out;
}

// ============================================================
// RANGE ITERATOR
// ============================================================
function rangeToCells(r, ctx) {
  if (!r || !r.__range) return [[r]];
  if (r.__data) return r.__data;
  const out = [];
  for (let i = r.r1; i <= r.r2; i++) {
    const row = [];
    for (let j = r.c1; j <= r.c2; j++) {
      row.push(ctx.getCell(i, j, r.sheet));
    }
    out.push(row);
  }
  return out;
}

function flattenRange(r, ctx) {
  const cells = rangeToCells(r, ctx);
  const out = [];
  for (const row of cells) for (const v of row) out.push(v);
  return out;
}

function isNumeric(v) {
  if (typeof v === "number") return Number.isFinite(v);
  if (typeof v === "string" && v !== "") {
    const n = Number(v);
    return Number.isFinite(n);
  }
  return false;
}

// ============================================================
// FUNCTION LIBRARY
// ============================================================
const FN = {};

// ---------- Math ----------
FN.SUM = (args, ctx) => {
  let s = 0;
  for (const a of args) {
    if (a && a.__range) {
      for (const v of flattenRange(a, ctx)) if (isNumeric(v)) s += toNum(v);
    } else if (isNumeric(a)) s += toNum(a);
    else if (isError(a)) return a;
  }
  return s;
};

FN.AVERAGE = (args, ctx) => {
  let s = 0, n = 0;
  for (const a of args) {
    if (a && a.__range) {
      for (const v of flattenRange(a, ctx)) {
        if (isNumeric(v)) { s += toNum(v); n++; }
      }
    } else if (isNumeric(a)) { s += toNum(a); n++; }
    else if (isError(a)) return a;
  }
  return n === 0 ? FERR.DIV : s / n;
};

FN.MIN = (args, ctx) => {
  let m = Infinity, found = false;
  for (const a of args) {
    if (a && a.__range) {
      for (const v of flattenRange(a, ctx)) if (isNumeric(v)) { m = Math.min(m, toNum(v)); found = true; }
    } else if (isNumeric(a)) { m = Math.min(m, toNum(a)); found = true; }
    else if (isError(a)) return a;
  }
  return found ? m : 0;
};

FN.MAX = (args, ctx) => {
  let m = -Infinity, found = false;
  for (const a of args) {
    if (a && a.__range) {
      for (const v of flattenRange(a, ctx)) if (isNumeric(v)) { m = Math.max(m, toNum(v)); found = true; }
    } else if (isNumeric(a)) { m = Math.max(m, toNum(a)); found = true; }
    else if (isError(a)) return a;
  }
  return found ? m : 0;
};

FN.COUNT = (args, ctx) => {
  let n = 0;
  for (const a of args) {
    if (a && a.__range) {
      for (const v of flattenRange(a, ctx)) if (isNumeric(v)) n++;
    } else if (isNumeric(a)) n++;
  }
  return n;
};

FN.COUNTA = (args, ctx) => {
  let n = 0;
  for (const a of args) {
    if (a && a.__range) {
      for (const v of flattenRange(a, ctx)) if (v != null && v !== "") n++;
    } else if (a != null && a !== "") n++;
  }
  return n;
};

FN.COUNTBLANK = (args, ctx) => {
  let n = 0;
  for (const a of args) {
    if (a && a.__range) {
      for (const v of flattenRange(a, ctx)) if (v == null || v === "") n++;
    } else if (a == null || a === "") n++;
  }
  return n;
};

// ---------- Subtotal (Total Row của Excel Table) ----------
// 1..11 / 101..111: AVERAGE COUNT COUNTA MAX MIN PRODUCT STDEV STDEVP SUM VAR VARP.
// 101..111 (bỏ qua hàng ẩn) xử lý như 1..11 vì engine thuần không biết hidden rows.
const SUBTOTAL_FNS = { 1: "avg", 2: "count", 3: "counta", 4: "max", 5: "min", 6: "product", 7: "stdev", 8: "stdevp", 9: "sum", 10: "var", 11: "varp" };
FN.SUBTOTAL = (args, ctx) => {
  if (!args.length) return FERR.VALUE;
  const num = toNum(args[0]);
  const kind = SUBTOTAL_FNS[num >= 101 ? num - 100 : num];
  if (!kind) return FERR.VALUE;
  const vals = [];
  for (const a of args.slice(1)) {
    if (a && a.__range) {
      for (const v of flattenRange(a, ctx)) { if (isError(v)) return v; vals.push(v); }
    } else { if (isError(a)) return a; vals.push(a); }
  }
  const nums = vals.filter(isNumeric).map(toNum);
  const n = nums.length;
  const sum = nums.reduce((t, v) => t + v, 0);
  switch (kind) {
    case "sum": return sum;
    case "count": return n;
    case "counta": return vals.filter(v => v != null && v !== "").length;
    case "avg": return n ? sum / n : FERR.DIV;
    case "max": return n ? Math.max(...nums) : 0;
    case "min": return n ? Math.min(...nums) : 0;
    case "product": return n ? nums.reduce((t, v) => t * v, 1) : 0;
    default: {
      const sample = kind === "stdev" || kind === "var";
      if (n < (sample ? 2 : 1)) return FERR.DIV;
      const mean = sum / n;
      const ss = nums.reduce((t, v) => t + (v - mean) * (v - mean), 0);
      const variance = ss / (sample ? n - 1 : n);
      return kind.startsWith("stdev") ? Math.sqrt(variance) : variance;
    }
  }
};
FN.ABS   = (a) => Math.abs(toNum(a[0]));
FN.SQRT  = (a) => { const n = toNum(a[0]); return n < 0 ? FERR.NUM : Math.sqrt(n); };
FN.POWER = (a) => Math.pow(toNum(a[0]), toNum(a[1]));
FN.MOD   = (a) => { const d = toNum(a[1]); return d === 0 ? FERR.DIV : toNum(a[0]) % d; };
FN.INT   = (a) => Math.floor(toNum(a[0]));
FN.ROUND = (a) => {
  const n = toNum(a[0]);
  const d = a[1] != null ? toNum(a[1]) : 0;
  const f = Math.pow(10, d);
  return Math.round(n * f) / f;
};
FN.ROUNDUP   = (a) => { const n = toNum(a[0]), d = toNum(a[1] ?? 0), f = Math.pow(10, d); return Math.ceil(n * f) / f; };
FN.ROUNDDOWN = (a) => { const n = toNum(a[0]), d = toNum(a[1] ?? 0), f = Math.pow(10, d); return Math.floor(n * f) / f; };
FN.PI    = () => Math.PI;
FN.RAND  = () => Math.random();
FN.GCD   = (args) => {
  const gcd = (a, b) => b === 0 ? a : gcd(b, a % b);
  let r = Math.abs(toNum(args[0]));
  for (let i = 1; i < args.length; i++) r = gcd(r, Math.abs(toNum(args[i])));
  return r;
};
FN.LCM   = (args) => {
  const gcd = (a, b) => b === 0 ? a : gcd(b, a % b);
  const lcm = (a, b) => (a * b) / gcd(a, b);
  let r = Math.abs(toNum(args[0]));
  for (let i = 1; i < args.length; i++) r = lcm(r, Math.abs(toNum(args[i])));
  return r;
};
FN.MEDIAN = (args, ctx) => {
  const arr = [];
  for (const a of args) {
    if (a && a.__range) {
      for (const v of flattenRange(a, ctx)) if (isNumeric(v)) arr.push(toNum(v));
    } else if (isNumeric(a)) {
      arr.push(toNum(a));
    }
  }
  if (!arr.length) return FERR.NUM;
  arr.sort((a, b) => a - b);
  const mid = arr.length >> 1;
  return arr.length % 2 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
};
FN.MODE = (args, ctx) => {
  const map = new Map();
  for (const a of args) {
    if (a && a.__range) for (const v of flattenRange(a, ctx)) {
      if (isNumeric(v)) { const n = toNum(v); map.set(n, (map.get(n) || 0) + 1); }
    }
    else if (isNumeric(a)) { const n = toNum(a); map.set(n, (map.get(n) || 0) + 1); }
  }
  let best = null, bestC = 0;
  for (const [k, c] of map) if (c > bestC) { best = k; bestC = c; }
  return bestC < 2 ? FERR.NA : best;
};
FN.SUMPRODUCT = (args, ctx) => {
  if (!args.length) return 0;
  const arrays = args.map(a => a && a.__range ? flattenRange(a, ctx) : [a]);
  const len = arrays[0].length;
  if (arrays.some(a => a.length !== len)) return FERR.VALUE;
  let sum = 0;
  for (let i = 0; i < len; i++) {
    let p = 1;
    for (const a of arrays) {
      const v = a[i];
      if (isError(v)) return v;
      p *= toNum(v);
    }
    sum += p;
  }
  return sum;
};

// ---------- Text ----------
FN.LEN    = (a) => toStr(a[0]).length;
FN.UPPER  = (a) => toStr(a[0]).toUpperCase();
FN.LOWER  = (a) => toStr(a[0]).toLowerCase();
FN.TRIM   = (a) => toStr(a[0]).trim().replace(/\s+/g, " ");
FN.CONCAT = (args) => args.map(toStr).join("");
FN.LEFT   = (a) => toStr(a[0]).slice(0, toNum(a[1] ?? 1));
FN.RIGHT  = (a) => { const s = toStr(a[0]); const n = toNum(a[1] ?? 1); return s.slice(Math.max(0, s.length - n)); };
FN.MID    = (a) => { const s = toStr(a[0]); const start = Math.max(1, toNum(a[1])) - 1; return s.slice(start, start + toNum(a[2])); };
FN.FIND   = (a) => {
  const hay = toStr(a[1]), needle = toStr(a[0]);
  const start = Math.max(1, toNum(a[2] ?? 1)) - 1;
  const idx = hay.indexOf(needle, start);
  return idx < 0 ? FERR.VALUE : idx + 1;
};
FN.SEARCH = (a) => {
  const hay = toStr(a[1]).toLowerCase(), needle = toStr(a[0]).toLowerCase();
  const start = Math.max(1, toNum(a[2] ?? 1)) - 1;
  const idx = hay.indexOf(needle, start);
  return idx < 0 ? FERR.VALUE : idx + 1;
};
FN.SUBSTITUTE = (a) => toStr(a[0]).split(toStr(a[1])).join(toStr(a[2]));
FN.REPLACE = (a) => {
  const s = toStr(a[0]);
  const start = Math.max(1, toNum(a[1])) - 1;
  const len = toNum(a[2]);
  return s.slice(0, start) + toStr(a[3]) + s.slice(start + len);
};
FN.TEXT = (a) => {
  const v = toNum(a[0]);
  const fmt = toStr(a[1]);
  if (fmt === "0")   return String(Math.round(v));
  if (fmt === "0.0") return v.toFixed(1);
  if (fmt === "0.00") return v.toFixed(2);
  const m = fmt.match(/^0\.(0+)$/);
  if (m) return v.toFixed(m[1].length);
  return String(v);
};
FN.VALUE  = (a) => { const n = Number(toStr(a[0])); return Number.isFinite(n) ? n : FERR.VALUE; };
FN.CHAR   = (a) => String.fromCharCode(toNum(a[0]));
FN.CODE   = (a) => toStr(a[0]).charCodeAt(0);
FN.TEXTJOIN = (args, ctx) => {
  const delim = toStr(args[0]);
  const skipEmpty = !!args[1];
  const parts = [];
  for (let i = 2; i < args.length; i++) {
    const a = args[i];
    if (a && a.__range) {
      for (const v of flattenRange(a, ctx)) {
        if (!skipEmpty || (v != null && v !== "")) parts.push(toStr(v));
      }
    } else {
      if (!skipEmpty || (a != null && a !== "")) parts.push(toStr(a));
    }
  }
  return parts.join(delim);
};
FN.REGEXMATCH = (a) => {
  try { return new RegExp(toStr(a[1])).test(toStr(a[0])); }
  catch { return FERR.VALUE; }
};
FN.REGEXEXTRACT = (a) => {
  try {
    const m = toStr(a[0]).match(new RegExp(toStr(a[1])));
    return m ? (m[1] ?? m[0]) : FERR.NA;
  } catch { return FERR.VALUE; }
};
FN.REGEXREPLACE = (a) => {
  try { return toStr(a[0]).replace(new RegExp(toStr(a[1]), "g"), toStr(a[2])); }
  catch { return FERR.VALUE; }
};

// ---------- Logic ----------
FN.IF  = (a) => (a[0] ? (a[1] ?? true) : (a[2] ?? false));
FN.IFS = (a) => {
  for (let i = 0; i + 1 < a.length; i += 2) {
    if (a[i]) return a[i + 1];
  }
  return FERR.NA;
};
FN.AND = (args, ctx) => {
  for (const a of args) {
    if (a && a.__range) {
      for (const v of flattenRange(a, ctx)) if (!v) return false;
    } else if (!a) return false;
  }
  return true;
};
FN.OR = (args, ctx) => {
  for (const a of args) {
    if (a && a.__range) {
      for (const v of flattenRange(a, ctx)) if (v) return true;
    } else if (a) return true;
  }
  return false;
};
FN.NOT = (a) => !a[0];
FN.XOR = (args, ctx) => {
  let c = 0;
  for (const a of args) {
    if (a && a.__range) {
      for (const v of flattenRange(a, ctx)) if (v) c++;
    } else if (a) c++;
  }
  return c % 2 === 1;
};

const ERR_TOLERANT_FN = new Set([
  "IFERROR", "IFNA", "ISERROR", "ISERR", "ISNA"
]);

FN.IFERROR = (a) => isError(a[0]) ? (a[1] ?? "") : a[0];
FN.IFNA    = (a) => a[0] === FERR.NA ? (a[1] ?? "") : a[0];
FN.ISBLANK = (a) => a[0] == null || a[0] === "";
FN.ISNUMBER = (a) => typeof a[0] === "number" && Number.isFinite(a[0]);
FN.ISTEXT = (a) => typeof a[0] === "string";
FN.ISLOGICAL = (a) => typeof a[0] === "boolean";
FN.ISERROR = (a) => isError(a[0]);
FN.ISERR = (a) => isError(a[0]) && a[0] !== FERR.NA;
FN.ISNA = (a) => a[0] === FERR.NA;
FN.NA = () => FERR.NA;

// ---------- Lookup ----------
FN.VLOOKUP = (args, ctx) => {
  const key = args[0];
  const range = args[1];
  const colIdx = toNum(args[2]) - 1;
  const approx = args[3] === false || args[3] === 0 ? false : true;
  if (!range || !range.__range) return FERR.VALUE;
  const rows = rangeToCells(range, ctx);
  if (colIdx < 0 || colIdx >= (rows[0]?.length || 0)) return FERR.REF;
  if (!approx) {
    for (const row of rows) if (eq(row[0], key)) return row[colIdx] ?? "";
    return FERR.NA;
  }
  let best = null;
  for (const row of rows) if (lt(row[0], key) || eq(row[0], key)) best = row;
  return best ? best[colIdx] ?? "" : FERR.NA;
};

FN.HLOOKUP = (args, ctx) => {
  const key = args[0];
  const range = args[1];
  const rowIdx = toNum(args[2]) - 1;
  const approx = args[3] === false || args[3] === 0 ? false : true;
  if (!range || !range.__range) return FERR.VALUE;
  const rows = rangeToCells(range, ctx);
  if (!rows.length) return FERR.REF;
  if (rowIdx < 0 || rowIdx >= rows.length) return FERR.REF;
  const header = rows[0];
  if (!approx) {
    for (let c = 0; c < header.length; c++) if (eq(header[c], key)) return rows[rowIdx][c] ?? "";
    return FERR.NA;
  }
  let bestC = -1;
  for (let c = 0; c < header.length; c++) if (lt(header[c], key) || eq(header[c], key)) bestC = c;
  return bestC >= 0 ? rows[rowIdx][bestC] ?? "" : FERR.NA;
};

FN.INDEX = (args, ctx) => {
  const range = args[0];
  const r = toNum(args[1]) - 1;
  const c = args[2] != null ? toNum(args[2]) - 1 : 0;
  if (!range || !range.__range) return FERR.VALUE;
  const rows = rangeToCells(range, ctx);
  if (r < 0 || r >= rows.length) return FERR.REF;
  if (c < 0 || c >= (rows[r]?.length || 0)) return FERR.REF;
  return rows[r][c];
};

FN.MATCH = (args, ctx) => {
  const key = args[0];
  const range = args[1];
  const type = args[2] != null ? toNum(args[2]) : 1;
  if (!range || !range.__range) return FERR.VALUE;
  const flat = flattenRange(range, ctx);
  if (type === 0) {
    for (let i = 0; i < flat.length; i++) if (eq(flat[i], key)) return i + 1;
    return FERR.NA;
  }
  if (type === 1) {
    let best = -1;
    for (let i = 0; i < flat.length; i++) if (lt(flat[i], key) || eq(flat[i], key)) best = i;
    return best >= 0 ? best + 1 : FERR.NA;
  }
  if (type === -1) {
    let best = -1;
    for (let i = 0; i < flat.length; i++) if (lt(key, flat[i]) || eq(flat[i], key)) best = i;
    return best >= 0 ? best + 1 : FERR.NA;
  }
  return FERR.VALUE;
};

FN.ROW = (args, ctx) => {
  if (!args.length) return ctx.currentRow != null ? ctx.currentRow + 1 : 1;
  const a = args[0];
  if (a && a.__range) return a.r1 + 1;
  return FERR.VALUE;
};
FN.COLUMN = (args, ctx) => {
  if (!args.length) return ctx.currentCol != null ? ctx.currentCol + 1 : 1;
  const a = args[0];
  if (a && a.__range) return a.c1 + 1;
  return FERR.VALUE;
};
FN.ROWS = (args) => {
  const a = args[0];
  if (a && a.__range) return a.r2 - a.r1 + 1;
  return FERR.VALUE;
};
FN.COLS = (args) => {
  const a = args[0];
  if (a && a.__range) return a.c2 - a.c1 + 1;
  return FERR.VALUE;
};

// ---------- Date ----------
FN.TODAY = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
FN.NOW = () => new Date().toISOString();
FN.YEAR  = (a) => new Date(toStr(a[0])).getFullYear();
FN.MONTH = (a) => new Date(toStr(a[0])).getMonth() + 1;
FN.DAY   = (a) => new Date(toStr(a[0])).getDate();

// ---------- Conditional aggregates ----------
function matchCond(v, op, c) {
  if (typeof op === "string" && typeof c !== "undefined") {
    switch (op) {
      case ">":  return toNum(v) >  toNum(c);
      case "<":  return toNum(v) <  toNum(c);
      case ">=": return toNum(v) >= toNum(c);
      case "<=": return toNum(v) <= toNum(c);
      case "=": case "==": return eq(v, c);
      case "<>": case "!=": return !eq(v, c);
    }
  }
  const s = toStr(op);
  const m = s.match(/^(>=|<=|<>|>|<|=)(.*)$/);
  if (m) {
    const [, o, c2] = m;
    return matchCond(v, o, c2);
  }
  return eq(v, op);
}

FN.COUNTIF = (args, ctx) => {
  const range = args[0];
  const criteria = args[1];
  if (!range || !range.__range) return 0;
  let n = 0;
  for (const v of flattenRange(range, ctx)) if (matchCond(v, criteria)) n++;
  return n;
};
FN.COUNTIFS = (args, ctx) => {
  if (args.length % 2) return FERR.VALUE;
  const ranges = [], criteria = [];
  for (let i = 0; i < args.length; i += 2) {
    if (!args[i] || !args[i].__range) return FERR.VALUE;
    ranges.push(flattenRange(args[i], ctx));
    criteria.push(args[i + 1]);
  }
  const len = ranges[0].length;
  if (ranges.some(r => r.length !== len)) return FERR.VALUE;
  let n = 0;
  for (let i = 0; i < len; i++) {
    let ok = true;
    for (let k = 0; k < ranges.length; k++) {
      if (!matchCond(ranges[k][i], criteria[k])) { ok = false; break; }
    }
    if (ok) n++;
  }
  return n;
};
FN.SUMIF = (args, ctx) => {
  const range = args[0];
  const criteria = args[1];
  const sumRange = args[2] ?? range;
  if (!range || !range.__range) return 0;
  if (!sumRange || !sumRange.__range) return 0;
  const r1 = flattenRange(range, ctx);
  const r2 = flattenRange(sumRange, ctx);
  let s = 0;
  for (let i = 0; i < r1.length; i++) if (matchCond(r1[i], criteria)) s += toNum(r2[i]);
  return s;
};
FN.AVERAGEIF = (args, ctx) => {
  const range = args[0];
  const criteria = args[1];
  const avgRange = args[2] ?? range;
  if (!range || !range.__range) return 0;
  if (!avgRange || !avgRange.__range) return 0;
  const r1 = flattenRange(range, ctx);
  const r2 = flattenRange(avgRange, ctx);
  let s = 0, n = 0;
  for (let i = 0; i < r1.length; i++) {
    if (matchCond(r1[i], criteria) && isNumeric(r2[i])) { s += toNum(r2[i]); n++; }
  }
  return n === 0 ? FERR.DIV : s / n;
};

// ---------- Array formulas ----------
FN.SEQUENCE = (args) => {
  const rows = Math.max(1, toNum(args[0] ?? 1));
  const cols = Math.max(1, toNum(args[1] ?? 1));
  const start = toNum(args[2] ?? 1);
  const step  = toNum(args[3] ?? 1);
  const data = [];
  let v = start;
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) { row.push(v); v += step; }
    data.push(row);
  }
  return { __range: true, sheet: null, r1: 0, c1: 0, r2: rows - 1, c2: cols - 1, __data: data };
};

FN.FILTER = (args, ctx) => {
  const range = args[0];
  const condRange = args[1];
  const op = args[2];
  const val = args[3];
  if (!range || !range.__range) return FERR.VALUE;
  if (!condRange || !condRange.__range) return FERR.VALUE;
  const rows = rangeToCells(range, ctx);
  const conds = rangeToCells(condRange, ctx);
  if (conds.length !== rows.length) return FERR.VALUE;
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const cvals = conds[i];
    let match = false;
    for (const cv of cvals) {
      if (op != null && val != null) {
        if (matchCond(cv, op, val)) { match = true; break; }
      } else {
        if (cv) { match = true; break; }
      }
    }
    if (match) out.push(rows[i]);
  }
  if (!out.length) return FERR.NA;
  const cols = out[0].length;
  return { __range: true, sheet: null, r1: 0, c1: 0, r2: out.length - 1, c2: cols - 1, __data: out };
};

FN.SORT = (args, ctx) => {
  const range = args[0];
  const colIdx = toNum(args[1] ?? 1) - 1;
  const dir = toStr(args[2] ?? "asc").toLowerCase();
  if (!range || !range.__range) return FERR.VALUE;
  const rows = rangeToCells(range, ctx).slice();
  const asc = dir !== "desc";
  rows.sort((a, b) => {
    const va = a[colIdx], vb = b[colIdx];
    if (eq(va, vb)) return 0;
    return lt(va, vb) === asc ? -1 : 1;
  });
  const cols = rows[0]?.length || 0;
  return { __range: true, sheet: null, r1: 0, c1: 0, r2: rows.length - 1, c2: cols - 1, __data: rows };
};

FN.UNIQUE = (args, ctx) => {
  const range = args[0];
  if (!range || !range.__range) return FERR.VALUE;
  const rows = rangeToCells(range, ctx);
  const seen = new Set();
  const out = [];
  for (const row of rows) {
    const key = JSON.stringify(row);
    if (!seen.has(key)) { seen.add(key); out.push(row); }
  }
  if (!out.length) return FERR.NA;
  const cols = out[0].length;
  return { __range: true, sheet: null, r1: 0, c1: 0, r2: out.length - 1, c2: cols - 1, __data: out };
};

FN.TRANSPOSE = (args, ctx) => {
  const range = args[0];
  if (!range || !range.__range) return FERR.VALUE;
  const rows = rangeToCells(range, ctx);
  if (!rows.length) return FERR.VALUE;
  const rCount = rows.length, cCount = rows[0].length;
  const out = [];
  for (let c = 0; c < cCount; c++) {
    const newRow = [];
    for (let r = 0; r < rCount; r++) newRow.push(rows[r][c]);
    out.push(newRow);
  }
  return { __range: true, sheet: null, r1: 0, c1: 0, r2: cCount - 1, c2: rCount - 1, __data: out };
};

FN.FLATTEN = (args, ctx) => {
  const range = args[0];
  if (!range || !range.__range) return FERR.VALUE;
  const flat = flattenRange(range, ctx);
  const data = flat.map(v => [v]);
  return { __range: true, sheet: null, r1: 0, c1: 0, r2: flat.length - 1, c2: 0, __data: data };
};

FN.ARRAY_CONSTRAIN = (args, ctx) => {
  const range = args[0];
  const rows = Math.max(1, toNum(args[1]));
  const cols = Math.max(1, toNum(args[2]));
  if (!range || !range.__range) return FERR.VALUE;
  const data = rangeToCells(range, ctx);
  const out = [];
  for (let r = 0; r < Math.min(rows, data.length); r++) {
    out.push(data[r].slice(0, cols));
  }
  const c2 = (out[0]?.length ?? 0) - 1;
  return { __range: true, sheet: null, r1: 0, c1: 0, r2: out.length - 1, c2, __data: out };
};

// ============================================================
// PUBLIC API — evaluateFormula
// ============================================================
export function evaluateFormula(expr, ctx) {
  try {
    const ast = parseCached(expr);
    return evalNode(ast, ctx);
  } catch (e) {
    if (e && e.message && e.message.startsWith("#")) return e.message;
    return FERR.PARSE;
  }
}

export function listFunctions() {
  return Object.keys(FN).sort();
}

// ============================================================
// ĐỔI TÊN SHEET TRONG CÔNG THỨC (v3.104.0)
//   Sheet2!A1 · 'Bán hàng'!A1 · S2!A1 · Sheet1:Sheet3!A1:B2
// ============================================================

/** Tên sheet an toàn khi ghi lại vào công thức (bọc nháy đơn nếu cần). */
export function sheetTokenText(name) {
  const s = String(name ?? "");
  return /^[A-Za-z_][A-Za-z0-9_.]*$/.test(s) ? s : `'${s.replace(/'/g, "''")}'`;
}

/** Độ dài chuỗi nguồn của một token tên (QIDENT tính cả nháy, REF/IDENT thô). */
function tokenSourceLen(expr, at, type) {
  if (type === T.QIDENT) {
    let j = at + 1;
    while (j < expr.length) {
      if (expr[j] === "'" && expr[j + 1] === "'") { j += 2; continue; }
      if (expr[j] === "'") return j + 1 - at;
      j++;
    }
    return expr.length - at;
  }
  const m = /^[A-Za-z0-9_$\u00C0-\u024F.]+/.exec(expr.slice(at));
  return m ? m[0].length : 0;
}

/**
 * Thay mọi tham chiếu tới sheet `oldName` bằng `newName` trong MỘT công thức.
 * Chỉ sửa vị trí tên sheet (liền sau là `!`, hoặc là biên đầu của khối 3-D
 * `Old:Other!A1`); không đụng chuỗi "…" trong ngoặc kép hay tên hàm.
 * @param {string} expr
 * @param {string} oldName
 * @param {string} newName
 * @returns {string}
 */
export function renameSheetRefs(expr, oldName, newName) {
  if (typeof expr !== "string" || !expr.startsWith("=")) return expr;
  if (!oldName || oldName === newName) return expr;
  let toks;
  try { toks = tokenize(expr); } catch { return expr; }
  const isNameType = (t) => t && (t.type === T.IDENT || t.type === T.QIDENT || t.type === T.REF);
  const sameOld = (t) => isNameType(t) && String(t.value).toLowerCase() === String(oldName).toLowerCase();
  const edits = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (!sameOld(t)) continue;
    const nx = toks[i + 1];
    if (!nx || typeof t.at !== "number") continue;
    const isSheet = nx.type === T.BANG ||
      (nx.type === T.COLON && isNameType(toks[i + 2]) && toks[i + 3] && toks[i + 3].type === T.BANG);
    if (!isSheet) continue;
    edits.push({ at: t.at, len: tokenSourceLen(expr, t.at, t.type), text: sheetTokenText(newName) });
  }
  if (!edits.length) return expr;
  let out = expr;
  for (const e of edits.reverse()) {
    out = out.slice(0, e.at) + e.text + out.slice(e.at + e.len);
  }
  return out;
}

// ============================================================
// EXTRACT DEPENDENCIES (dùng parseCached — shared với evaluateFormula)
// ============================================================
export function extractDependencies(expr) {
  const result = { cells: [], ranges: [], named: [], calls: [], threeD: [] };
  if (typeof expr !== "string" || !expr) return result;

  let ast;
  try { ast = parseCached(expr); }
  catch { return result; }

  const seenCells = new Set();
  const seenRanges = new Set();
  const seenNamed = new Set();
  const seen3D = new Set();

  /** Khối sheet 3-D (Sheet1:Sheet3) — depgraph mới biết thứ tự sheet. */
  const push3D = (fromSheet, toSheet, rect, ref) => {
    const key = `${fromSheet}:${toSheet}!${rect.r1}:${rect.c1}:${rect.r2}:${rect.c2}`;
    if (seen3D.has(key)) return;
    seen3D.add(key);
    result.threeD.push({ fromSheet, toSheet, ...rect, ref });
  };

  const walk = (node) => {
    if (!node || typeof node !== "object") return;
    switch (node.type) {
      case "num": case "str": case "bool": case "err":
        return;
      case "un":
        walk(node.arg);
        return;
      case "bin":
        walk(node.left);
        walk(node.right);
        return;
      case "ref": {
        const p = parseRefInternal(node.value);
        if (!p) return;
        const key = `${node.sheet || ""}!${node.value.toUpperCase()}`;
        if (!seenCells.has(key)) {
          seenCells.add(key);
          result.cells.push({
            sheet: node.sheet || null,
            row: p.row,
            col: p.col,
            absRow: p.absRow,
            absCol: p.absCol,
            addr: node.value.toUpperCase()
          });
        }
        return;
      }
      case "range": {
        const fromRef = node.from?.type === "ref";
        const toRef = node.to?.type === "ref";
        if (!fromRef || !toRef) {
          // ⭐ v3.109.0 — A:B / Sheet2!A:B / 1:1 / Sheet2!1:3: dependency là
          // cả cột/hàng → dùng biên tối đa để depgraph luôn dùng range-level.
          const ea = rangeEndpoint(node.from);
          const eb = rangeEndpoint(node.to);
          /** @type {{r1:number,r2:number,c1:number,c2:number}|null} */
          let rect = null;
          if (ea && eb && ea.kind === "col" && eb.kind === "col") {
            rect = {
              r1: 0, r2: WHOLE_COL_ROWS - 1,
              c1: Math.min(ea.col, eb.col), c2: Math.max(ea.col, eb.col)
            };
          } else if (ea && eb && ea.kind === "row" && eb.kind === "row") {
            rect = {
              r1: Math.min(ea.row, eb.row), r2: Math.max(ea.row, eb.row),
              c1: 0, c2: WHOLE_ROW_COLS - 1
            };
          }
          if (rect) {
            const sheet = node.from.sheet || node.to.sheet || null;
            const key = `${sheet || ""}!${rect.r1}:${rect.c1}:${rect.r2}:${rect.c2}`;
            if (!seenRanges.has(key)) {
              seenRanges.add(key);
              result.ranges.push({
                sheet, ...rect,
                ref: `${node.from.value ?? ""}:${node.to.value ?? ""}`.toUpperCase()
              });
            }
          } else {
            walk(node.from);
            walk(node.to);
          }
          return;
        }
        walk(node.from);
        walk(node.to);
        if (node.from?.type === "ref" && node.to?.type === "ref") {
          const fa = parseRefInternal(node.from.value);
          const fb = parseRefInternal(node.to.value);
          const shA = node.from.sheet || null;
          const shB = node.to.sheet || null;
          if (fa && fb && shA && shB && shA !== shB) {
            // 3-D viết kiểu Sheet1!A1:Sheet2!A1
            push3D(shA, shB, {
              r1: Math.min(fa.row, fb.row), c1: Math.min(fa.col, fb.col),
              r2: Math.max(fa.row, fb.row), c2: Math.max(fa.col, fb.col)
            }, `${node.from.value}:${node.to.value}`.toUpperCase());
          } else if (fa && fb) {
            const r1 = Math.min(fa.row, fb.row);
            const r2 = Math.max(fa.row, fb.row);
            const c1 = Math.min(fa.col, fb.col);
            const c2 = Math.max(fa.col, fb.col);
            // Sheet chỉ ghi một vế (Sheet2!A1:A2) → cả vùng thuộc Sheet2.
            const sheet = shA || shB;
            const key = `${sheet || ""}!${r1}:${c1}:${r2}:${c2}`;
            if (!seenRanges.has(key)) {
              seenRanges.add(key);
              result.ranges.push({
                sheet,
                r1, c1, r2, c2,
                ref: `${node.from.value}:${node.to.value}`.toUpperCase()
              });
            }
          }
        }
        return;
      }
      case "range3d": {
        const fa = parseRefInternal(node.addr);
        const fb = parseRefInternal(node.addr2 || node.addr);
        if (fa && fb) {
          push3D(node.fromSheet, node.toSheet, {
            r1: Math.min(fa.row, fb.row), c1: Math.min(fa.col, fb.col),
            r2: Math.max(fa.row, fb.row), c2: Math.max(fa.col, fb.col)
          }, `${node.fromSheet}:${node.toSheet}!${node.addr}${node.addr2 ? ":" + node.addr2 : ""}`.toUpperCase());
        }
        return;
      }
      case "ident": {
        const name = node.value;
        if (!FN[name] && name !== "TRUE" && name !== "FALSE") {
          const key = `${node.sheet || ""}::${name}`;
          if (!seenNamed.has(key)) {
            seenNamed.add(key);
            result.named.push({ name, sheet: node.sheet || null });
          }
        }
        return;
      }
      case "call": {
        result.calls.push(node.name);
        for (const a of node.args) walk(a);
        return;
      }
      case "array": {
        for (const row of node.rows) for (const n of row) walk(n);
        return;
      }
    }
  };

  walk(ast);
  return result;
}

export function isErrTolerant(fnName) {
  return ERR_TOLERANT_FN.has(String(fnName).toUpperCase());
}