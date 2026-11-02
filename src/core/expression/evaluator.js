// ============================================================
// PenAutoWeb — Expression Evaluator
// ⭐ v3.18.0 — MASTER UPGRADE
//   · LRU AST cache (2000) — thay unbounded Map
//   · LRU path-split cache (1000) — cho getPath()
//   · Early-exit regex: skip nếu string không chứa "{{"
//   · Freeze AST nodes → chống mutate từ bên ngoài
//   · Giữ 100% API: evaluate, compileExpr + whitelist fn +
//     method call an toàn (arr.concat, str.split, obj.hasOwnProperty…)
// ============================================================

import { LIMITS } from "../../shared/constants.js";

import {
  lookupSheet, lookupCell, lookupCellAt, lookupRow, lookupCol,
  lookupRange, lookupDataRows
} from "../table/lookup.js";

// ============================================================
// LRU CACHE (private)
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

const _astCache  = new LRU(LIMITS.EVAL_CACHE_SIZE);
const _pathCache = new LRU(LIMITS.EVAL_PATH_CACHE_SIZE);

// ============================================================
// WHITELIST
// ============================================================
const WHITELIST_FN = new Set([
  "len","upper","lower","trim","split","join","contains","startsWith","endsWith",
  "number","string","bool","round","abs","min","max","now","uuid","json","parseJSON",
  "replace","substr","indexOf",
  "sheet","cell","cellAt","row","col","range","dataRows",
  "vault"
]);

const METHOD_BLACKLIST = new Set([
  "constructor", "__proto__", "prototype",
  "call", "apply", "bind",
  "eval", "Function"
]);

const OPS = Object.freeze({
  "+": { p: 60, f: (a,b)=>a+b },
  "-": { p: 60, f: (a,b)=>a-b },
  "*": { p: 70, f: (a,b)=>a*b },
  "/": { p: 70, f: (a,b)=>a/b },
  "%": { p: 70, f: (a,b)=>a%b },
  "==":{ p: 40, f: (a,b)=>a==b },
  "!=":{ p: 40, f: (a,b)=>a!=b },
  "===":{p: 40, f: (a,b)=>a===b },
  "!==":{p: 40, f: (a,b)=>a!==b },
  "<": { p: 50, f: (a,b)=>a<b },
  "<=":{ p: 50, f: (a,b)=>a<=b },
  ">": { p: 50, f: (a,b)=>a>b },
  ">=":{ p: 50, f: (a,b)=>a>=b },
  "&&":{ p: 30, f: (a,b)=>a&&b },
  "||":{ p: 20, f: (a,b)=>a||b }
});

// ============================================================
// TOKENIZER
// ============================================================
function tokenize(src){
  const out=[]; let i=0;
  const n = src.length;
  while (i < n){
    const c = src[i];
    if (c === " " || c === "\t" || c === "\n" || c === "\r") { i++; continue; }
    if (c >= "0" && c <= "9"){
      let j=i; while (j<n && /[0-9.]/.test(src[j])) j++;
      out.push({t:"num", v:Number(src.slice(i,j))}); i=j; continue;
    }
    if (c === '"' || c === "'"){
      let j=i+1, s="";
      while (j<n && src[j]!==c){
        if (src[j]==="\\"){ j++; s += src[j] ?? ""; } else s += src[j];
        j++;
      }
      if (j >= n) throw new Error("Expr: chuỗi chưa đóng");
      out.push({t:"str", v:s}); i=j+1; continue;
    }
    if (/[A-Za-z_$]/.test(c)){
      let j=i; while (j<n && /[A-Za-z0-9_$.]/.test(src[j])) j++;
      out.push({t:"id", v:src.slice(i,j)}); i=j; continue;
    }
    const three = src.slice(i, i+3);
    if (three === "===" || three === "!=="){ out.push({t:"op", v:three}); i+=3; continue; }
    const two = src.slice(i, i+2);
    if (["==","!=","<=",">=","&&","||"].includes(two)){ out.push({t:"op", v:two}); i+=2; continue; }
    if ("+-*/%<>".includes(c)){ out.push({t:"op", v:c}); i++; continue; }
    if (c === "!"){ out.push({t:"op", v:"!"}); i++; continue; }
    if (c === "("){ out.push({t:"("}); i++; continue; }
    if (c === ")"){ out.push({t:")"}); i++; continue; }
    if (c === ","){ out.push({t:","}); i++; continue; }
    if (c === "?"){ out.push({t:"?"}); i++; continue; }
    if (c === ":"){ out.push({t:":"}); i++; continue; }
    if (c === "["){ out.push({t:"["}); i++; continue; }
    if (c === "]"){ out.push({t:"]"}); i++; continue; }
    if (c === "{"){ out.push({t:"{"}); i++; continue; }
    if (c === "}"){ out.push({t:"}"}); i++; continue; }
    if (c === "."){ out.push({t:"."}); i++; continue; }
    throw new Error("Expr: ký tự lạ ở " + i + ": " + c);
  }
  return out;
}

// ============================================================
// PARSER — Pratt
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

function parse(tokens){
  let pos = 0;
  const peek = () => tokens[pos];
  const eat = (t) => {
    if (!peek() || peek().t !== t) {
      throw new Error("Expr: cần " + t + ", gặp " + JSON.stringify(peek()));
    }
    return tokens[pos++];
  };

  function parsePrimary(){
    const tk = peek();
    if (!tk) throw new Error("Expr: hết token");
    if (tk.t === "num"){ pos++; return {k:"lit", v:tk.v}; }
    if (tk.t === "str"){ pos++; return {k:"lit", v:tk.v}; }
    if (tk.t === "["){
      pos++;
      const arr=[];
      if (peek() && peek().t !== "]"){
        arr.push(parseExpr(0));
        while (peek() && peek().t === ","){
          pos++; if (peek().t === "]") break;
          arr.push(parseExpr(0));
        }
      }
      eat("]"); return {k:"arr", v:arr};
    }
    if (tk.t === "{"){
      pos++;
      const obj={};
      if (peek() && peek().t !== "}"){
        const keyTok = peek();
        if (keyTok.t !== "str" && keyTok.t !== "id") throw new Error("Expr: object cần key");
        pos++;
        eat(":"); obj[keyTok.v] = parseExpr(0);
        while (peek() && peek().t === ","){
          pos++; if (peek().t === "}") break;
          const k2 = peek();
          if (k2.t !== "str" && k2.t !== "id") throw new Error("Expr: object cần key");
          pos++;
          eat(":"); obj[k2.v] = parseExpr(0);
        }
      }
      eat("}"); return {k:"obj", v:obj};
    }
    if (tk.t === "id"){
      pos++;
      if (tk.v === "true")  return {k:"lit", v:true};
      if (tk.v === "false") return {k:"lit", v:false};
      if (tk.v === "null" || tk.v === "undefined") return {k:"lit", v:null};
      if (peek() && peek().t === "("){
        pos++;
        const args=[];
        if (peek() && peek().t !== ")"){
          args.push(parseExpr(0));
          while (peek() && peek().t === ","){ pos++; args.push(parseExpr(0)); }
        }
        eat(")");
        const dotIdx = tk.v.lastIndexOf(".");
        if (dotIdx > 0) {
          return {
            k: "mcall",
            objPath: tk.v.slice(0, dotIdx),
            method: tk.v.slice(dotIdx + 1),
            args
          };
        }
        return {k:"call", name:tk.v, args};
      }
      return {k:"id", path:tk.v};
    }
    if (tk.t === "("){ pos++; const e = parseExpr(0); eat(")"); return e; }
    if (tk.t === "op" && tk.v === "!"){ pos++; return {k:"un", op:"!", v:parsePostfix()}; }
    if (tk.t === "op" && tk.v === "-"){ pos++; return {k:"un", op:"-", v:parsePostfix()}; }
    throw new Error("Expr: không hiểu " + JSON.stringify(tk));
  }

  function parsePostfix(){
    let node = parsePrimary();
    while (peek()){
      const tk = peek();
      if (tk.t === "["){
        pos++;
        const idx = parseExpr(0);
        eat("]");
        node = { k: "index", obj: node, idx };
        continue;
      }
      if (tk.t === "."){
        pos++;
        const idt = peek();
        if (!idt || idt.t !== "id") throw new Error("Expr: sau '.' cần tên thuộc tính");
        pos++;
        const parts = String(idt.v).split(".");
        if (peek() && peek().t === "("){
          pos++;
          const args = [];
          if (peek() && peek().t !== ")"){
            args.push(parseExpr(0));
            while (peek() && peek().t === ","){ pos++; args.push(parseExpr(0)); }
          }
          eat(")");
          let obj = node;
          for (let i = 0; i < parts.length - 1; i++) obj = { k: "member", obj, name: parts[i] };
          node = { k: "mcall2", obj, method: parts[parts.length - 1], args };
        } else {
          for (const p of parts) node = { k: "member", obj: node, name: p };
        }
        continue;
      }
      break;
    }
    return node;
  }

  function parseExpr(minP){
    let left = parsePostfix();
    while (true){
      const tk = peek();
      if (!tk) break;
      if (tk.t === "?"){
        const p = 5; if (p < minP) break;
        pos++; const thenE = parseExpr(0); eat(":"); const elseE = parseExpr(p);
        left = {k:"tern", c:left, t:thenE, e:elseE}; continue;
      }
      if (tk.t === "op"){
        const op = OPS[tk.v]; if (!op) break;
        if (op.p < minP) break;
        pos++;
        const right = parseExpr(op.p + 1);
        left = {k:"bin", op:tk.v, l:left, r:right};
        continue;
      }
      break;
    }
    return left;
  }
  const ast = parseExpr(0);
  if (pos !== tokens.length) throw new Error("Expr: token dư ở " + pos);
  return ast;
}

// ============================================================
// CONTEXT PATH LOOKUP — cached split
// ============================================================
function getPath(ctx, path){
  let parts = _pathCache.get(path);
  if (!parts) {
    parts = path.split(".");
    _pathCache.set(path, parts);
  }
  let cur = ctx;
  for (let i = 0; i < parts.length; i++){
    if (cur == null) return undefined;
    cur = cur[parts[i]];
  }
  return cur;
}

// ============================================================
// METHOD CALL (safe)
// ============================================================
function callMethod(obj, method, args) {
  if (METHOD_BLACKLIST.has(method)) {
    throw new Error("Expr: method không được phép: " + method);
  }
  if (obj == null) {
    throw new Error(`Expr: không thể gọi "${method}" trên null/undefined`);
  }
  const fn = obj[method];
  if (typeof fn !== "function") {
    throw new Error(`Expr: "${method}" không phải function`);
  }
  return fn.apply(obj, args);
}

// ============================================================
// WHITELIST FUNCTIONS
// ============================================================
function callFn(name, args){
  if (!WHITELIST_FN.has(name)) throw new Error("Expr: hàm không được phép: " + name);
  switch (name){
    case "len": return (args[0] ?? "").length;
    case "upper": return String(args[0]).toUpperCase();
    case "lower": return String(args[0]).toLowerCase();
    case "trim": return String(args[0]).trim();
    case "split": return String(args[0]).split(args[1] ?? ",");
    case "join": return (args[0] || []).join(args[1] ?? ",");
    case "contains": return String(args[0]).includes(String(args[1]));
    case "startsWith": return String(args[0]).startsWith(String(args[1]));
    case "endsWith": return String(args[0]).endsWith(String(args[1]));
    case "number": return Number(args[0]);
    case "string": return String(args[0]);
    case "bool": return Boolean(args[0]);
    case "round": return Math.round(Number(args[0]));
    case "abs": return Math.abs(Number(args[0]));
    case "min": return Math.min(...args.map(Number));
    case "max": return Math.max(...args.map(Number));
    case "now": return Date.now();
    case "uuid": return (crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Math.random()).slice(2);
    case "json": return JSON.stringify(args[0]);
    case "parseJSON": try { return JSON.parse(args[0]); } catch { return null; }
    case "replace": return String(args[0]).split(String(args[1])).join(String(args[2] ?? ""));
    case "substr": return String(args[0]).substr(Number(args[1]), args[2] != null ? Number(args[2]) : undefined);
    case "indexOf": return String(args[0]).indexOf(String(args[1]));

    case "sheet":    return lookupSheet(args[0], args[1]);
    case "cell":     return lookupCell(args[0], args[1]);
    case "cellAt":   return lookupCellAt(args[0], args[1], args[2]);
    case "row":      return lookupRow(args[0], args[1]);
    case "col":      return lookupCol(args[0], args[1]);
    case "range":    return lookupRange(args[0], args[1]);
    case "dataRows": return lookupDataRows(args[0], args[1]);
    case "vault": {
      if (!_vaultProvider) {
        throw new Error("Expr: vault() chưa có provider (chỉ chạy trong runtime SW)");
      }
      return _vaultProvider(String(args[0] ?? ""));
    }
  }
}

// ============================================================
// VAULT PROVIDER (⭐ v3.99.0)
// Provider do background SW cài — trả về giá trị đã đánh dấu
// nhạy cảm (xem shared/sensitive.js) để redact khi serialize.
// ============================================================
let _vaultProvider = null;

/** @param {(name: string) => any} fn */
export function setVaultProvider(fn) {
  _vaultProvider = typeof fn === "function" ? fn : null;
}

// ============================================================
// AST EVAL
// ============================================================
function evalNode(node, ctx){
  switch (node.k){
    case "lit": return node.v;
    case "arr": {
      const arr = node.v;
      const out = new Array(arr.length);
      for (let i = 0; i < arr.length; i++) out[i] = evalNode(arr[i], ctx);
      return out;
    }
    case "obj": {
      const o = {};
      const keys = Object.keys(node.v);
      for (let i = 0; i < keys.length; i++) {
        o[keys[i]] = evalNode(node.v[keys[i]], ctx);
      }
      return o;
    }
    case "id": return getPath(ctx, node.path);
    case "index": {
      const o = evalNode(node.obj, ctx);
      if (o == null) return undefined;
      return o[evalNode(node.idx, ctx)];
    }
    case "member": {
      const o = evalNode(node.obj, ctx);
      return o == null ? undefined : o[node.name];
    }
    case "mcall2": {
      const o = evalNode(node.obj, ctx);
      return callMethod(o, node.method, node.args.map(a => evalNode(a, ctx)));
    }
    case "un": {
      const v = evalNode(node.v, ctx);
      if (node.op === "!") return !v;
      if (node.op === "-") return -v;
      throw new Error("Toán tử một ngôi không hỗ trợ: " + node.op);
    }
    case "bin": {
      // Short-circuit
      if (node.op === "&&") return evalNode(node.l, ctx) && evalNode(node.r, ctx);
      if (node.op === "||") return evalNode(node.l, ctx) || evalNode(node.r, ctx);
      const a = evalNode(node.l, ctx);
      const b = evalNode(node.r, ctx);
      return OPS[node.op].f(a, b);
    }
    case "tern":
      return evalNode(node.c, ctx) ? evalNode(node.t, ctx) : evalNode(node.e, ctx);
    case "call":
      return callFn(node.name, node.args.map(a => evalNode(a, ctx)));
    case "mcall": {
      const obj = getPath(ctx, node.objPath);
      const args = node.args.map(a => evalNode(a, ctx));
      return callMethod(obj, node.method, args);
    }
  }
  throw new Error("Expr: node không hỗ trợ " + node.k);
}

// ============================================================
// PUBLIC API
// ============================================================
export function compileExpr(src){
  const cached = _astCache.get(src);
  if (cached) return cached;
  const ast = freezeNode(parse(tokenize(src)));
  _astCache.set(src, ast);
  return ast;
}

export function evaluate(value, ctx){
  if (value == null) return value;

  if (typeof value === "string"){
    // ⭐ v3.18.0 — Early exit: skip regex nếu không có "{{"
    if (value.indexOf("{{") === -1) return value;

    // Full-string match fast path
    const m = value.match(/^\s*\{\{([\s\S]+)\}\}\s*$/);
    if (m && m[1].indexOf("{{") === -1 && m[1].indexOf("}}") === -1) {
      return evalNode(compileExpr(m[1]), ctx);
    }
    // Inline replace
    return value.replace(/\{\{([\s\S]+?)\}\}/g, (_, e) => {
      const v = evalNode(compileExpr(e), ctx);
      return v == null ? "" : String(v);
    });
  }

  if (typeof value !== "object") return value;

  if (Array.isArray(value)) {
    const out = new Array(value.length);
    for (let i = 0; i < value.length; i++) out[i] = evaluate(value[i], ctx);
    return out;
  }

  const out = {};
  for (const key of Object.keys(value)) out[key] = evaluate(value[key], ctx);
  return out;
}

/** ⭐ v3.18.0 — clear cache (dùng khi load scenario mới) */
export function clearExprCache() {
  _astCache.clear();
  _pathCache.clear();
}

/** ⭐ v3.18.0 — stats cho debug */
export function getExprStats() {
  return {
    astCache: _astCache.size,
    astMax: _astCache.max,
    pathCache: _pathCache.size,
    pathMax: _pathCache.max
  };
}