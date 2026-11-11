// ============================================================
// PenAutoWeb — TypeScript type-stripper (zero dependency)
// ⭐ v3.112.0 — dùng cho master action `script` mode=ts.
//
// Chuyển TypeScript "thuần type" → JavaScript chạy được, KHÔNG
// compile: chỉ bỏ cú pháp type. Hỗ trợ:
//   · interface / type alias / declare / namespace (bỏ)
//   · import type · export type · { type X } specifier
//   · annotation biến, tham số, return type, class field
//   · generic <T> ở khai báo + lời gọi
//   · as / satisfies · non-null `!` · optional `?`
//   · enum → const object · decorator (bỏ theo dòng)
//   · modifier class (public/private/protected/readonly/abstract…)
//
// KHÔNG hỗ trợ (giữ nguyên → SyntaxError khi chạy):
//   JSX/TSX · decorator có logic · namespace lồng phức tạp ·
//   type annotation bên trong template literal ${...}.
// ============================================================

// ─── Tokenizer ──────────────────────────────────────────────
// Punct xếp dài → ngắn. `<` `>` luôn tách 1 ký tự để generic parse được.
const PUNCT = [
  ">>>=", "===", "!==", "**=", "||=", "&&=", "??=", "...", "=>", "?.", "??",
  "==", "!=", "++", "--", "+=", "-=", "*=", "/=", "%=", "|=", "&=", "^=", "**",
  "+", "-", "*", "/", "%", "=", "<", ">", "!", "?", "~", "&", "|", "^",
  ":", ";", ",", ".", "(", ")", "[", "]", "{", "}", "#", "@"
];

const REGEX_PREFIX_KEYWORDS = new Set([
  "return", "typeof", "instanceof", "in", "of", "new", "delete", "void",
  "throw", "case", "do", "else", "yield", "await"
]);

function isIdStart(ch) {
  return /[A-Za-z_$\u0080-\uFFFF]/.test(ch);
}
function isIdPart(ch) {
  return /[A-Za-z0-9_$\u0080-\uFFFF]/.test(ch);
}

function tokenize(src) {
  const out = [];
  let i = 0;
  let line = 1;
  let prevSig = null;

  const push = (type, start, end, line) => {
    const tok = { type, start, end, raw: src.slice(start, end), line };
    out.push(tok);
    if (type !== "comment") prevSig = tok;
    return tok;
  };

  const regexAllowed = () => {
    if (!prevSig) return true;
    if (prevSig.type === "ident") return REGEX_PREFIX_KEYWORDS.has(prevSig.raw);
    return !["str", "template", "num", "regex", ")", "]", "}", "++", "--"].includes(prevSig.raw)
      && prevSig.type !== "str";
  };

  while (i < src.length) {
    const ch = src[i];
    const startLine = line;

    if (ch === "\n") { line++; i++; continue; }
    if (ch === " " || ch === "\t" || ch === "\r") { i++; continue; }

    // Comment
    if (ch === "/" && src[i + 1] === "/") {
      const s = i;
      while (i < src.length && src[i] !== "\n") i++;
      push("comment", s, i, startLine);
      continue;
    }
    if (ch === "/" && src[i + 1] === "*") {
      const s = i;
      i += 2;
      while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) {
        if (src[i] === "\n") line++;
        i++;
      }
      i = Math.min(src.length, i + 2);
      push("comment", s, i, startLine);
      continue;
    }

    // String
    if (ch === '"' || ch === "'") {
      const s = i;
      const q = ch;
      i++;
      while (i < src.length) {
        if (src[i] === "\\") { i += 2; continue; }
        if (src[i] === "\n") { line++; }
        if (src[i] === q) { i++; break; }
        i++;
      }
      push("str", s, i, startLine);
      continue;
    }

    // Template literal (giữ nguyên, kể cả ${...})
    if (ch === "`") {
      const s = i;
      i++;
      let depth = 0;
      while (i < src.length) {
        const c = src[i];
        if (c === "\\") { i += 2; continue; }
        if (c === "\n") line++;
        if (depth === 0 && c === "`") { i++; break; }
        if (c === "$" && src[i + 1] === "{") { depth++; i += 2; continue; }
        if (depth > 0 && c === "{") { depth++; i++; continue; }
        if (depth > 0 && c === "}") { depth--; i++; continue; }
        i++;
      }
      push("template", s, i, startLine);
      continue;
    }

    // Regex literal
    if (ch === "/" && regexAllowed()) {
      const s = i;
      i++;
      let inClass = false;
      let closed = false;
      while (i < src.length) {
        const c = src[i];
        if (c === "\\") { i += 2; continue; }
        if (c === "\n") break;
        if (c === "[") inClass = true;
        else if (c === "]") inClass = false;
        else if (c === "/" && !inClass) { i++; closed = true; break; }
        i++;
      }
      if (closed) {
        while (i < src.length && /[a-z]/i.test(src[i])) i++;
        push("regex", s, i, startLine);
        continue;
      }
      // Không phải regex → fallback punct "/"
      i = s + 1;
      push("punct", s, i, startLine);
      continue;
    }

    // Number
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(src[i + 1] || ""))) {
      const s = i;
      i++;
      while (i < src.length && /[0-9a-fA-FxXoObBeE._]/.test(src[i])) {
        if ((src[i] === "e" || src[i] === "E") && (src[i + 1] === "+" || src[i + 1] === "-")) i++;
        i++;
      }
      push("num", s, i, startLine);
      continue;
    }

    // Identifier / keyword
    if (isIdStart(ch)) {
      const s = i;
      i++;
      while (i < src.length && isIdPart(src[i])) i++;
      push("ident", s, i, startLine);
      continue;
    }

    // Punct
    let matched = "";
    for (const p of PUNCT) {
      if (src.startsWith(p, i)) { matched = p; break; }
    }
    if (!matched) matched = ch;
    push("punct", i, i + matched.length, startLine);
    i += matched.length;
  }

  return out;
}

// ─── Helpers ───────────────────────────────────────────────
const OPEN = { "(": ")", "[": "]", "{": "}" };
const CLOSE = new Set([")", "]", "}"]);
const EXPR_END = new Set([")", "]", "}", "str", "num", "template", "regex"]);
const ARROW = "=>";

function isTypeish(tok) {
  if (!tok) return true;
  if (tok.type === "ident") return true;
  if (tok.type === "str" || tok.type === "num") return true;
  return [",", ".", "[", "]", "{", "}", "(", ")", "<", ">", "|", "&", "?", ":", "-", "...", ARROW]
    .includes(tok.raw);
}

function findMatch(tokens, openIdx) {
  const open = tokens[openIdx].raw;
  const close = OPEN[open];
  let depth = 0;
  for (let j = openIdx; j < tokens.length; j++) {
    const t = tokens[j];
    if (t.type === "comment") continue;
    if (t.raw === open) depth++;
    else if (t.raw === close) {
      depth--;
      if (depth === 0) return j;
    }
  }
  return -1;
}

function makeView(tokens) {
  const del = new Set();
  const repl = new Map();
  const sigCache = new Map();

  const isDel = (i) => del.has(i);
  const sigIndexAfter = (i) => {
    for (let j = i + 1; j < tokens.length; j++) if (tokens[j].type !== "comment") return j;
    return -1;
  };
  const sigIndexBefore = (i) => {
    for (let j = i - 1; j >= 0; j--) if (tokens[j].type !== "comment") return j;
    return -1;
  };
  const next = (i) => {
    if (!sigCache.has(i)) sigCache.set(i, sigIndexAfter(i));
    return sigCache.get(i);
  };
  const prev = (i) => sigIndexBefore(i);
  const rawAt = (i) => (i >= 0 ? tokens[i].raw : "");
  const typeAt = (i) => (i >= 0 ? tokens[i].type : "");

  const deleteRange = (from, to) => {
    for (let j = from; j <= to && j < tokens.length; j++) del.add(j);
  };
  const prevLive = (i) => {
    for (let j = i - 1; j >= 0; j--) {
      if (tokens[j].type !== "comment" && !del.has(j)) return j;
    }
    return -1;
  };
  const replaceRange = (from, to, text) => {
    for (let j = from; j <= to && j < tokens.length; j++) j === from ? repl.set(j, text) : del.add(j);
  };

  /**
   * Bỏ 1 type expression bắt đầu tại i.
   * Trả về index token ĐẦU TIÊN sau type (không thuộc type).
   */
  function skipType(i, opts = {}) {
    let j = i;
    let depth = 0;
    let first = true;
    let lastLine = tokens[i] ? tokens[i].line : 0;

    while (j < tokens.length) {
      const t = tokens[j];
      if (t.type === "comment") { j++; continue; }
      const r = t.raw;

      if (depth === 0 && !first) {
        if (r === ";" || r === "," || r === ")" || r === "]" || r === "}") return j;
        if (r === "=" && !opts.returnType) return j;
        if (opts.returnType && (r === "{" || r === ARROW)) return j;
        if (opts.expr && [")", "]", "}", ";", ",", "=", "+", "-", "*", "/", "%", "&&", "||", "??", ARROW].includes(r)) return j;
        if (t.line > lastLine && ![",", ".", "|", "&", "?", ":", "<", ">", ARROW].includes(r)) return j;
      }

      if (r === "(" || r === "[" || r === "{") {
        if (r === "{" && depth === 0 && !first) return j; // body/object expression
        if (r === "{" && depth === 0 && first && !opts.objectType) return j;
        const m = findMatch(tokens, j);
        if (m < 0) return j;
        j = m + 1;
        first = false;
        lastLine = tokens[m].line;
        continue;
      }
      if (r === "<") { depth++; j++; first = false; continue; }
      if (r === ">") {
        if (depth === 0) return j;
        depth--; j++; first = false; continue;
      }
      if (CLOSE.has(r)) return j;
      if (depth === 0 && r === "=" && opts.expr) return j;

      first = false;
      lastLine = t.line;
      j++;
    }
    return j;
  }

  /**
   * Xác định `(` tại openIdx có phải danh sách tham số không.
   */
  function isParamList(openIdx) {
    const closeIdx = findMatch(tokens, openIdx);
    if (closeIdx < 0) return false;
    const p = prev(openIdx);
    const pRaw = rawAt(p);
    const after = next(closeIdx);
    const afterRaw = rawAt(after);

    if (["if", "for", "while", "switch", "with"].includes(pRaw)) return false;
    if (pRaw === "function") return true;
    if (afterRaw === ARROW) return true;
    if (afterRaw === ":" && typeAt(after) === "punct") return true;
    if (afterRaw === "{" && typeAt(after) === "punct") {
      // `foo(a) {` chỉ hợp lệ trong class/object method → tham số
      return true;
    }
    if (pRaw === "*" || pRaw === "async") return true;
    return false;
  }

  return {
    tokens, del, repl, isDel, next, prev, prevLive, rawAt, typeAt,
    deleteRange, replaceRange, skipType, isParamList, findMatch, sigIndexAfter
  };
}

// ─── Transformer passes ────────────────────────────────────
function stripDeclarations(v) {
  const { tokens, deleteRange, next, prev, rawAt, typeAt } = v;

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type !== "ident") continue;
    const r = t.raw;

    // `@decorator` theo dòng
    if (r === "@") continue;

    if (r === "interface" || r === "namespace" || r === "module") {
      const nameIdx = next(i);
      if (r !== "interface" && (rawAt(nameIdx) === "{" || rawAt(nameIdx) === '"')) {
        // namespace "x" { ... } hoặc anonymous module
      }
      const braceIdx = (() => {
        let j = nameIdx;
        while (j >= 0 && j < tokens.length && rawAt(j) !== "{") {
          if (rawAt(j) === ";" || rawAt(j) === "}") return -1;
          j = next(j);
        }
        return j;
      })();
      if (braceIdx >= 0) {
        const closeIdx = v.findMatch(tokens, braceIdx);
        if (closeIdx >= 0) { deleteRange(i, closeIdx); i = closeIdx; continue; }
      }
    }

    if (r === "type") {
      const p = prev(i);
      const pRaw = rawAt(p);
      const stmtStart = p < 0 || [";", "{", "}", "export", "declare", "default"].includes(pRaw)
        || tokens[i].line > tokens[p].line;
      if (!stmtStart) continue;
      if (typeAt(next(i)) !== "ident") continue;
      // type X<...> = ...
      let j = next(i);
      while (j >= 0) {
        if (rawAt(j) === "=") break;
        if (rawAt(j) === ";" || rawAt(j) === "}") { j = -1; break; }
        j = next(j);
      }
      if (j < 0) continue;
      let k = v.skipType(next(j), { expr: false, objectType: true });
      if (rawAt(k) === ";") k++;
      deleteRange(i, Math.min(k, tokens.length) - 1);
      i = k - 1;
      continue;
    }

    if (r === "declare") {
      const p = prev(i);
      const stmtStart = p < 0 || [";", "{", "}", "export"].includes(rawAt(p)) || tokens[i].line > tokens[p].line;
      if (!stmtStart) continue;
      let j = i;
      let depth = 0;
      let end = tokens.length - 1;
      for (; j < tokens.length; j++) {
        const rr = rawAt(j);
        if (rr === "{" || rr === "(" || rr === "[") depth++;
        else if (rr === "}" || rr === ")" || rr === "]") {
          depth--;
          if (depth === 0) { end = j; break; }
        } else if (rr === ";" && depth === 0) { end = j; break; }
        else if (depth === 0 && tokens[j].line > tokens[i].line && j !== i && rr !== "=") {
          end = j - 1; break;
        }
      }
      deleteRange(i, end);
      i = end;
      continue;
    }
  }
}

function stripTypeImports(v) {
  const { tokens, deleteRange, next, prev, rawAt } = v;

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type !== "ident") continue;
    if (t.raw !== "import" && t.raw !== "export") continue;

    const n = next(i);
    if (rawAt(n) !== "type") continue;
    const after = next(n);
    // `import type {X} from` / `export type {X}` / `export type X = ...`
    if (rawAt(after) === "from" || rawAt(after) === ",") continue;
    let j = i;
    let depth = 0;
    for (; j < tokens.length; j++) {
      const r = rawAt(j);
      if (r === "{" || r === "(" || r === "[") depth++;
      else if (r === "}" || r === ")" || r === "]") {
        depth--;
        if (depth === 0 && r === "}") {
          let k = next(j);
          if (rawAt(k) === "from") { k = next(k); if (k >= 0) j = k; }
          let semi = next(j);
          if (rawAt(semi) === ";") j = semi;
          break;
        }
      } else if (r === ";" && depth === 0) break;
      else if (depth === 0 && tokens[j].line > tokens[i].line && j > i) { j--; break; }
    }
    deleteRange(i, j);
    i = j;
  }

  // `import { type A, B }` → bỏ specifier `type A`
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type !== "ident" || tokens[i].raw !== "type") continue;
    if (v.isDel(i)) continue;
    const p = prev(i);
    if (rawAt(p) !== "{" && rawAt(p) !== ",") continue;

    // Xác nhận đang ở trong cặp { } của import/export (không phải object literal)
    let brace = p;
    while (brace >= 0 && rawAt(brace) !== "{") brace = prev(brace);
    if (brace < 0) continue;
    const kw = prev(brace);
    if (kw < 0 || (rawAt(kw) !== "import" && rawAt(kw) !== "export")) continue;

    let end = next(i);
    if (tokens[end] && tokens[end].type === "ident") {
      let alias = next(end);
      if (rawAt(alias) === "as") end = next(alias) >= 0 ? next(alias) : end;
      const comma = next(end);
      if (rawAt(comma) === ",") end = comma;
      deleteRange(i, end);
    }
  }
}

function stripEnums(v) {
  const { tokens, replaceRange, next, prev, rawAt } = v;

  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type !== "ident" || tokens[i].raw !== "enum") continue;
    if (v.isDel(i)) continue;
    const p = prev(i);
    if (!(p < 0 || ["export", "declare", "const", ";", "{", "}"].includes(rawAt(p)))) continue;
    const nameIdx = next(i);
    if (!tokens[nameIdx] || tokens[nameIdx].type !== "ident") continue;
    const braceIdx = next(nameIdx);
    if (rawAt(braceIdx) !== "{") continue;
    const closeIdx = v.findMatch(tokens, braceIdx);
    if (closeIdx < 0) continue;

    const members = [];
    let pendingKey = null;
    let state = "key";
    for (let j = braceIdx + 1; j < closeIdx; j++) {
      const t = tokens[j];
      if (t.type === "comment") continue;
      if (t.raw === ",") {
        if (pendingKey !== null) { members.push([pendingKey, pendingKey]); pendingKey = null; }
        state = "key";
        continue;
      }
      if (state === "key" && t.type === "ident") { pendingKey = t.raw; state = "afterKey"; continue; }
      if (state === "afterKey") {
        if (t.raw === "=") { state = "value"; continue; }
        if (pendingKey !== null) { members.push([pendingKey, pendingKey]); pendingKey = null; state = "key"; }
        continue;
      }
      if (state === "value" && (t.type === "num" || t.type === "str")) {
        const v2 = t.type === "num" ? Number(t.raw) : t.raw.slice(1, -1);
        members.push([pendingKey, v2]);
        pendingKey = null;
        state = "key";
      }
    }
    if (pendingKey !== null) members.push([pendingKey, pendingKey]);

    const body = members
      .map(([k, val2]) => `${JSON.stringify(k)}: ${typeof val2 === "number" ? val2 : JSON.stringify(val2)}`)
      .join(", ");
    replaceRange(i, closeIdx, `const ${tokens[nameIdx].raw} = Object.freeze({ ${body} });`);
    i = closeIdx;
  }
}

function stripAsSatisfies(v) {
  const { tokens, deleteRange, next, prev } = v;

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type !== "ident" || (t.raw !== "as" && t.raw !== "satisfies")) continue;
    if (v.isDel(i)) continue;
    const p = prev(i);
    if (p < 0) continue;
    const pTok = tokens[p];
    const exprEnd = EXPR_END.has(pTok.raw)
      || pTok.type === "ident"
      || pTok.type === "num"
      || pTok.type === "str"
      || pTok.type === "template"
      || pTok.type === "regex";
    if (!exprEnd) continue;

    const startType = next(i);
    if (!isTypeish(tokens[startType])) continue;
    const end = v.skipType(startType, { expr: true, objectType: true });
    deleteRange(i, Math.min(end, tokens.length) - 1);
    i = Math.max(i, end - 1);
  }
}

function stripNonNull(v) {
  const { tokens, del, next, prev, rawAt } = v;
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].raw !== "!") continue;
    const p = prev(i);
    const n = next(i);
    const pOk = p >= 0 && (tokens[p].type === "ident" || [")", "]"].includes(rawAt(p)));
    const nOk = n >= 0 && [".", "(", ")", ",", ";", "]", "}", "=", "?", ":", "[", "=>"].includes(rawAt(n));
    if (pOk && nOk) del.add(i);
  }
}

function stripParamList(v, openIdx) {
  const { tokens, deleteRange, next, rawAt } = v;
  const closeIdx = v.findMatch(tokens, openIdx);
  if (closeIdx < 0) return;

  let depth = 0;
  for (let j = openIdx + 1; j < closeIdx; j++) {
    const r = rawAt(j);
    if (r === "(" || r === "[" || r === "{") { depth++; continue; }
    if (r === ")" || r === "]" || r === "}") { depth--; continue; }

    // TS `this` parameter
    if (depth === 0 && tokens[j].type === "ident" && tokens[j].raw === "this") {
      let k = next(j);
      if (rawAt(k) === ":") k = v.skipType(next(k), { objectType: true });
      if (rawAt(k) === ",") k = next(k);
      deleteRange(j, Math.min(k, tokens.length) - 1);
      j = k - 1;
      continue;
    }

    if (depth === 0 && tokens[j].type === "ident"
      && ["public", "private", "protected", "readonly", "override"].includes(tokens[j].raw)) {
      deleteRange(j, j);
      continue;
    }

    if (depth === 0 && r === "?") {
      const n = next(j);
      if (rawAt(n) === ":") v.del.add(j);
      continue;
    }

    if (depth === 0 && r === ":") {
      const end = v.skipType(next(j), { objectType: true });
      deleteRange(j, Math.min(end, tokens.length) - 1);
      j = end - 1;
    }
  }
}

function stripAnnotations(v) {
  const { tokens, deleteRange, next, rawAt } = v;

  // ─── Tham số + return type ───
  for (let i = 0; i < tokens.length; i++) {
    if (rawAt(i) !== "(") continue;
    if (!v.isParamList(i)) continue;
    stripParamList(v, i);

    const closeIdx = v.findMatch(tokens, i);
    if (closeIdx < 0) continue;
    let after = next(closeIdx);
    if (rawAt(after) === ":") {
      const end = v.skipType(next(after), { returnType: true, objectType: false });
      deleteRange(after, Math.min(end, tokens.length) - 1);
    }
  }

  // ─── Khai báo biến const/let/var ───
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type !== "ident" || !["const", "let", "var"].includes(t.raw)) continue;
    if (v.isDel(i)) continue;
    let j = next(i);
    let depth = 0;
    for (; j >= 0 && j < tokens.length; j = next(j)) {
      const r = rawAt(j);
      if (r === "{" || r === "(" || r === "[") { depth++; continue; }
      if (r === "}" || r === ")" || r === "]") { depth--; continue; }
      if (depth > 0) continue;
      if (r === "=" || r === ";" || r === ")") break;
      if (r === ",") break;
      if (r === ":") {
        const end = v.skipType(next(j), { objectType: true });
        deleteRange(j, Math.min(end, tokens.length) - 1);
        j = end - 1;
        if (j < 0) break;
      }
      if (tokens[j].line > t.line && j > 0) break;
    }
  }

  // ─── Class: implements / field / modifier ───
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type !== "ident" || tokens[i].raw !== "class") continue;
    if (v.isDel(i)) continue;

    // implements A, B
    let j = next(i);
    let classBrace = -1;
    while (j >= 0 && rawAt(j) !== "{") {
      if (rawAt(j) === "implements") {
        let k = next(j);
        while (k >= 0 && rawAt(k) !== "{" && rawAt(k) !== ";" && rawAt(k) !== "=>") k = next(k);
        classBrace = k;
        deleteRange(j, Math.min(k, tokens.length) - 1);
        break;
      }
      if (rawAt(j) === "{") { classBrace = j; break; }
      j = next(j);
    }
    if (classBrace < 0 && rawAt(j) === "{") classBrace = j;
    if (classBrace < 0) continue;
    j = classBrace;
    if (rawAt(j) !== "{") continue;

    const closeIdx = v.findMatch(tokens, j);
    if (closeIdx < 0) continue;

    let depth = 0;
    for (let k = j + 1; k < closeIdx; k++) {
      if (v.isDel(k)) continue;
      const r = rawAt(k);
      if (r === "{" || r === "(" || r === "[") { depth++; continue; }
      if (r === "}" || r === ")" || r === "]") { depth--; continue; }
      if (depth !== 0) continue;

      const tok = tokens[k];
      const p = v.prevLive(k);
      const pRaw = rawAt(p);
      const MODIFIERS = ["public", "private", "protected", "readonly", "abstract", "override", "declare", "static"];
      const memberStart = p < 0
        || ["{", ";", "}", "(", ",", ...MODIFIERS].includes(pRaw)
        || tok.line > tokens[p].line;

      if (!memberStart) continue;

      if (tok.type === "ident" && ["public", "private", "protected", "readonly", "abstract", "override", "declare"].includes(tok.raw)) {
        const n = next(k);
        if (n >= 0 && (tokens[n].type === "ident" || rawAt(n) === "#" || rawAt(n) === "[")) {
          v.del.add(k);
          continue;
        }
      }

      // field annotation: name? : Type
      if (tok.type === "ident" || rawAt(k) === "#") {
        let n = next(k);
        if (rawAt(n) === "?") { v.del.add(n); n = next(n); }
        if (rawAt(n) === "!") { v.del.add(n); n = next(n); }
        if (rawAt(n) === ":") {
          const end = v.skipType(next(n), { objectType: true });
          deleteRange(n, Math.min(end, tokens.length) - 1);
          k = end - 1;
        }
      }
    }
  }
}

function stripGenerics(v) {
  const { tokens, deleteRange, next, rawAt } = v;

  for (let i = 0; i < tokens.length; i++) {
    if (rawAt(i) !== "<" || v.isDel(i)) continue;

    // Tìm `>` cân bằng
    let depth = 0;
    let close = -1;
    for (let j = i; j < tokens.length; j++) {
      if (v.isDel(j)) continue;
      const r = rawAt(j);
      if (r === "<") depth++;
      else if (r === ">") { depth--; if (depth === 0) { close = j; break; } }
      else if (r === ";" || r === "}" || r === "{" || r === "=" || r === ")") break;
    }
    if (close < 0) continue;

    const p = v.prevLive(i);
    const pRaw = rawAt(p);
    const pTok = p >= 0 ? tokens[p] : null;

    const after = next(close);
    const afterRaw = rawAt(after);
    const afterTok = tokens[after];

    const prevOk = pTok && (
      pTok.type === "ident"
      || pTok.type === "num"
      || pTok.type === "str"
      || [")", "]", ">", "=", "(", ",", ";"].includes(pRaw)
      || (pTok.type === "template")
    );

    // generic call: fn<T>( · new Map<K,V>() · obj.method<T>()
    const isCall = afterRaw === "(" && prevOk;
    // generic declaration: class X<T> { · function f<T>() ·
    // arrow/function expression: (…)=<T>() => · = <T,>()
    const isDecl = (afterRaw === "{" && prevOk)
      || (afterRaw === "(" && ["=", "(", ",", ";"].includes(pRaw))
      || (afterRaw === ARROW && prevOk)
      || (afterTok && afterTok.type === "ident" && ["extends", "implements"].includes(afterTok.raw))
      || (afterTok && afterTok.type === "ident" && pRaw === "function");

    if (!isCall && !isDecl) continue;

    // Chỉ xoá khi nội dung trông giống type
    let ok = true;
    for (let j = i + 1; j < close; j++) {
      if (v.isDel(j)) continue;
      if (!isTypeish(tokens[j])) { ok = false; break; }
    }
    if (!ok) continue;

    deleteRange(i, close);
    i = close;
  }

  // `export default abstract class`
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type === "ident" && tokens[i].raw === "abstract" && rawAt(next(i)) === "class") {
      v.del.add(i);
    }
  }
}

function stripDecorators(v) {
  const { tokens, deleteRange, prev, rawAt } = v;
  for (let i = 0; i < tokens.length; i++) {
    if (rawAt(i) !== "@") continue;
    const p = prev(i);
    if (p >= 0 && tokens[i].line === tokens[p].line) continue;
    let j = i;
    while (j < tokens.length && tokens[j].line === tokens[i].line) j++;
    deleteRange(i, j - 1);
    i = j - 1;
  }
}

// ─── Public API ────────────────────────────────────────────
/**
 * Chuyển TypeScript → JavaScript (bỏ type syntax).
 * @param {string} src
 * @returns {string}
 */
export function stripTypeScript(src) {
  if (typeof src !== "string" || src === "") return "";
  const tokens = tokenize(src);
  if (tokens.length === 0) return "";

  const v = makeView(tokens);
  stripDeclarations(v);
  stripTypeImports(v);
  stripEnums(v);
  stripAsSatisfies(v);
  stripNonNull(v);
  stripAnnotations(v);
  stripGenerics(v);
  stripDecorators(v);

  let out = "";
  let last = 0;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    out += src.slice(last, t.start);
    if (v.repl.has(i)) out += v.repl.get(i);
    else if (!v.del.has(i)) out += t.raw;
    last = t.end;
  }
  out += src.slice(last);
  return out;
}

/** Có vẻ là TypeScript? (dùng cho UI hint) */
export function looksLikeTypeScript(src) {
  return /(^|\n)\s*(interface|type|enum|declare|namespace)\s+[A-Za-z_$]/.test(src)
    || /\b(implements|satisfies)\b/.test(src)
    || /:\s*(string|number|boolean|any|unknown|void|never|\[\]|[A-Z][A-Za-z0-9_]*(<|\s*[=;,){]|$))/.test(src);
}

export default stripTypeScript;
