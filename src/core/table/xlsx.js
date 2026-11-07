// ============================================================
// Custom XLSX module
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Memory cap cho uncompressed (XLSX_MEM_CAP_BYTES = 100MB)
//   · Progress callback cho readXLSX / writeXLSX
//   · Streaming inflate với check size incremental
//   · Chunked base64 → bytes (không spread)
//   · Giữ 100% API: readXLSX, writeXLSX, isXlsxAvailable
// ============================================================

import { colToNum, makeAddr, parseRange } from "./addr.js";
import { tableAutoFilterRange } from "./tables.js";
import { normalizeSparklineGroup } from "./sparklines.js";
import { sheetTokenText } from "./formula.js";
import { LIMITS } from "../../shared/constants.js";
import { RpaError, ErrCode } from "../exception/errors.js";

// ═══════════════════════════════════════════════════════════
// 1. CRC32
// ═══════════════════════════════════════════════════════════
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  }
  return (c ^ 0xFFFFFFFF) >>> 0;
}

// ═══════════════════════════════════════════════════════════
// 2. Deflate / Inflate — với mem cap + chunk streaming
// ═══════════════════════════════════════════════════════════
const HAS_STREAMS = (typeof CompressionStream !== "undefined")
  && (typeof DecompressionStream !== "undefined");

/**
 * Inflate với cap memory.
 * @throws RpaError(E_RESOURCE) khi vượt cap.
 */
async function inflateRaw(bytes, maxBytes) {
  const cap = Number.isFinite(maxBytes) && maxBytes > 0
    ? maxBytes
    : LIMITS.XLSX_MEM_CAP_BYTES;

  const ds = new DecompressionStream("deflate-raw");
  const writer = ds.writable.getWriter();
  writer.write(bytes);
  writer.close();

  const reader = ds.readable.getReader();
  const chunks = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > cap) {
      try { reader.cancel(); } catch {}
      throw new RpaError(
        ErrCode.RESOURCE,
        `XLSX: file giải nén vượt cap (${Math.round(cap / 1024 / 1024)}MB)`
      );
    }
    chunks.push(value);
  }

  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}

async function deflateRaw(bytes) {
  if (!HAS_STREAMS) return null;
  const cs = new CompressionStream("deflate-raw");
  const writer = cs.writable.getWriter();
  writer.write(bytes);
  writer.close();

  const reader = cs.readable.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}

// ═══════════════════════════════════════════════════════════
// 3. Text
// ═══════════════════════════════════════════════════════════
const _enc = new TextEncoder();
const _dec = new TextDecoder("utf-8");
const utf8Encode = (s) => _enc.encode(s);
const utf8Decode = (b) => _dec.decode(b);

// ═══════════════════════════════════════════════════════════
// 4. Progress helper
// ═══════════════════════════════════════════════════════════
function _emitProgress(onProgress, phase, loaded, total) {
  if (typeof onProgress !== "function") return;
  try {
    onProgress({
      phase,
      loaded,
      total,
      pct: total > 0 ? Math.round((loaded / total) * 100) : 0
    });
  } catch { /* swallow */ }
}

// ═══════════════════════════════════════════════════════════
// 5. ZIP Reader — with mem cap check
// ═══════════════════════════════════════════════════════════
async function unzip(arrayBuffer, opts = {}) {
  const cap = Number.isFinite(opts.maxUncompressed) && opts.maxUncompressed > 0
    ? opts.maxUncompressed
    : LIMITS.XLSX_MEM_CAP_BYTES;
  const onProgress = opts.onProgress;

  const bytes = new Uint8Array(arrayBuffer);
  const dv = new DataView(arrayBuffer);

  let eocdOffset = -1;
  const minPos = Math.max(0, bytes.length - 22 - 65536);
  for (let i = bytes.length - 22; i >= minPos; i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocdOffset = i; break; }
  }
  if (eocdOffset < 0) {
    throw new RpaError(ErrCode.DATA, "XLSX: không tìm thấy EOCD — file ZIP hỏng?");
  }

  const totalEntries = dv.getUint16(eocdOffset + 10, true);
  const cdOffset = dv.getUint32(eocdOffset + 16, true);

  const entries = [];
  let p = cdOffset;

  // ⭐ v3.18.0 — Pre-check tổng uncompressed
  let totalUncompressed = 0;
  for (let i = 0; i < totalEntries; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) {
      throw new RpaError(ErrCode.DATA, "XLSX: CD signature sai");
    }
    const uncompSize = dv.getUint32(p + 24, true);
    totalUncompressed += uncompSize;
    if (totalUncompressed > cap) {
      throw new RpaError(
        ErrCode.RESOURCE,
        `XLSX: file giải nén vượt cap (${Math.round(cap / 1024 / 1024)}MB) — ` +
        `tổng ${Math.round(totalUncompressed / 1024 / 1024)}MB`
      );
    }
    const method     = dv.getUint16(p + 10, true);
    const compSize   = dv.getUint32(p + 20, true);
    const nameLen    = dv.getUint16(p + 28, true);
    const extraLen   = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const localOffset = dv.getUint32(p + 42, true);
    const name = utf8Decode(bytes.subarray(p + 46, p + 46 + nameLen));
    entries.push({ name, method, compSize, uncompSize, localOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }

  const files = new Map();
  let processed = 0;

  for (const e of entries) {
    const lo = e.localOffset;
    if (dv.getUint32(lo, true) !== 0x04034b50) {
      throw new RpaError(ErrCode.DATA, "XLSX: LFH signature sai");
    }
    const lNameLen  = dv.getUint16(lo + 26, true);
    const lExtraLen = dv.getUint16(lo + 28, true);
    const dataStart = lo + 30 + lNameLen + lExtraLen;
    const compData = bytes.subarray(dataStart, dataStart + e.compSize);

    let data;
    if (e.method === 0)      data = compData;
    else if (e.method === 8) data = await inflateRaw(compData, cap);
    else {
      throw new RpaError(ErrCode.DATA, "XLSX: ZIP method không hỗ trợ: " + e.method);
    }

    files.set(e.name, data);
    processed += e.uncompSize;
    _emitProgress(onProgress, "read", processed, totalUncompressed);
  }
  return files;
}

// ═══════════════════════════════════════════════════════════
// 6. ZIP Writer
// ═══════════════════════════════════════════════════════════
async function zip(filesMap, opts = {}) {
  const onProgress = opts.onProgress;
  const localChunks = [];
  const cdChunks = [];
  let localOffset = 0;

  const entries = [...filesMap.entries()];
  let processed = 0;
  let total = 0;
  for (const [, data] of entries) total += data.length;
  _emitProgress(onProgress, "write", 0, total);

  for (const [name, data] of entries) {
    const nameBytes = utf8Encode(name);
    const crc = crc32(data);
    let compressed = await deflateRaw(data);
    let method = 8;
    if (!compressed) { compressed = data; method = 0; }

    const lfh = new Uint8Array(30 + nameBytes.length);
    const lfhDv = new DataView(lfh.buffer);
    lfhDv.setUint32(0, 0x04034b50, true);
    lfhDv.setUint16(4, 20, true);
    lfhDv.setUint16(6, 0, true);
    lfhDv.setUint16(8, method, true);
    lfhDv.setUint16(10, 0, true);
    lfhDv.setUint16(12, 0x21, true);
    lfhDv.setUint32(14, crc, true);
    lfhDv.setUint32(18, compressed.length, true);
    lfhDv.setUint32(22, data.length, true);
    lfhDv.setUint16(26, nameBytes.length, true);
    lfhDv.setUint16(28, 0, true);
    lfh.set(nameBytes, 30);
    localChunks.push(lfh, compressed);

    const cd = new Uint8Array(46 + nameBytes.length);
    const cdDv = new DataView(cd.buffer);
    cdDv.setUint32(0, 0x02014b50, true);
    cdDv.setUint16(4, 20, true);
    cdDv.setUint16(6, 20, true);
    cdDv.setUint16(8, 0, true);
    cdDv.setUint16(10, method, true);
    cdDv.setUint16(12, 0, true);
    cdDv.setUint16(14, 0x21, true);
    cdDv.setUint32(16, crc, true);
    cdDv.setUint32(20, compressed.length, true);
    cdDv.setUint32(24, data.length, true);
    cdDv.setUint16(28, nameBytes.length, true);
    cdDv.setUint16(30, 0, true);
    cdDv.setUint16(32, 0, true);
    cdDv.setUint16(34, 0, true);
    cdDv.setUint16(36, 0, true);
    cdDv.setUint32(38, 0, true);
    cdDv.setUint32(42, localOffset, true);
    cd.set(nameBytes, 46);
    cdChunks.push(cd);

    localOffset += lfh.length + compressed.length;

    processed += data.length;
    _emitProgress(onProgress, "write", processed, total);
  }

  const cdSize = cdChunks.reduce((n, c) => n + c.length, 0);
  const eocd = new Uint8Array(22);
  const eocdDv = new DataView(eocd.buffer);
  eocdDv.setUint32(0, 0x06054b50, true);
  eocdDv.setUint16(4, 0, true);
  eocdDv.setUint16(6, 0, true);
  eocdDv.setUint16(8, cdChunks.length, true);
  eocdDv.setUint16(10, cdChunks.length, true);
  eocdDv.setUint32(12, cdSize, true);
  eocdDv.setUint32(16, localOffset, true);
  eocdDv.setUint16(20, 0, true);

  const totalOut = localOffset + cdSize + 22;
  const out = new Uint8Array(totalOut);
  let o = 0;
  for (const c of localChunks) { out.set(c, o); o += c.length; }
  for (const c of cdChunks)    { out.set(c, o); o += c.length; }
  out.set(eocd, o);
  return out.buffer;
}

// ═══════════════════════════════════════════════════════════
// 7. XML helpers
// ═══════════════════════════════════════════════════════════
function xmlEscape(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"
  }[c]));
}

function xmlParse(str) {
  const doc = new DOMParser().parseFromString(str, "application/xml");
  const err = doc.querySelector("parsererror");
  if (err) throw new RpaError(ErrCode.DATA, "XLSX: XML lỗi — " + (err.textContent || "").slice(0, 100));
  return doc;
}

function firstChild(el, localName) {
  if (!el) return null;
  for (const c of el.childNodes) {
    if (c.nodeType === 1 && c.localName === localName) return c;
  }
  return null;
}

function children(el, localName) {
  const out = [];
  if (!el) return out;
  for (const c of el.childNodes) {
    if (c.nodeType === 1 && (!localName || c.localName === localName)) out.push(c);
  }
  return out;
}

// ═══════════════════════════════════════════════════════════
// 8. Color helpers
// ═══════════════════════════════════════════════════════════
function toArgb(hex) {
  if (!hex) return null;
  let h = String(hex).trim();
  if (h.startsWith("#")) h = h.slice(1);
  if (h.length === 3) h = h.split("").map(c => c + c).join("");
  if (h.length === 6) return "FF" + h.toUpperCase();
  if (h.length === 8) return h.toUpperCase();
  return null;
}

function fromArgb(argb) {
  if (!argb) return null;
  if (!/^[0-9A-Fa-f]{8}$/.test(argb)) return null;
  return "#" + argb.slice(2).toUpperCase();
}

function normColor(hex) {
  if (!hex) return "#000000";
  const s = String(hex).trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(s)) return s.toUpperCase();
  if (/^[0-9A-Fa-f]{6}$/.test(s)) return "#" + s.toUpperCase();
  return "#000000";
}

// ═══════════════════════════════════════════════════════════
// 9. Font helpers
// ═══════════════════════════════════════════════════════════
const DEFAULT_FONT = {
  bold: false, italic: false, underline: false, strike: false,
  color: null, size: 11, name: "Calibri"
};

function parseFontElement(el) {
  const font = { ...DEFAULT_FONT };
  if (!el) return font;
  if (firstChild(el, "b")) font.bold = true;
  if (firstChild(el, "i")) font.italic = true;
  if (firstChild(el, "u")) font.underline = true;
  if (firstChild(el, "strike")) font.strike = true;
  const szEl = firstChild(el, "sz");
  if (szEl) font.size = parseFloat(szEl.getAttribute("val")) || 11;
  const nameEl = firstChild(el, "name");
  if (nameEl) font.name = nameEl.getAttribute("val") || "Calibri";
  const colorEl = firstChild(el, "color");
  if (colorEl) {
    const rgb = colorEl.getAttribute("rgb");
    const c = fromArgb(rgb);
    if (c) font.color = c;
  }
  return font;
}

function fontKeyFromFmt(fmt) {
  return [
    fmt.bold ? "b" : "",
    fmt.italic ? "i" : "",
    fmt.underline ? "u" : "",
    fmt.strike ? "s" : "",
    (fmt.color || "").toUpperCase()
  ].join("|");
}

function fontDefFromFmt(fmt) {
  return {
    bold: !!fmt.bold,
    italic: !!fmt.italic,
    underline: !!fmt.underline,
    strike: !!fmt.strike,
    color: fmt.color ? normColor(fmt.color) : null,
    size: 11,
    name: "Calibri"
  };
}

function buildFontXml(font) {
  let xml = "<font>";
  if (font.bold) xml += "<b/>";
  if (font.italic) xml += "<i/>";
  if (font.strike) xml += "<strike/>";
  if (font.underline) xml += "<u/>";
  if (font.size) xml += `<sz val="${font.size}"/>`;
  if (font.color) {
    const argb = toArgb(font.color);
    if (argb) xml += `<color rgb="${argb}"/>`;
  }
  xml += `<name val="${xmlEscape(font.name || "Calibri")}"/>`;
  xml += "</font>";
  return xml;
}

// ═══════════════════════════════════════════════════════════
// 10. Fill helpers
// ═══════════════════════════════════════════════════════════
function parseFillElement(el) {
  if (!el) return null;
  const pf = firstChild(el, "patternFill");
  if (!pf) return null;
  const patternType = pf.getAttribute("patternType") || "none";
  if (patternType === "none") return null;
  let fgColor = null;
  const fgEl = firstChild(pf, "fgColor");
  if (fgEl) {
    const rgb = fgEl.getAttribute("rgb");
    fgColor = fromArgb(rgb);
  }
  if (!fgColor) {
    const bgEl = firstChild(pf, "bgColor");
    if (bgEl) fgColor = fromArgb(bgEl.getAttribute("rgb"));
  }
  return { patternType, fgColor };
}

function buildFillXml(fill) {
  if (!fill) return `<fill><patternFill patternType="none"/></fill>`;
  if (fill.patternType === "gray125") {
    return `<fill><patternFill patternType="gray125"/></fill>`;
  }
  const argb = toArgb(fill.fgColor) || "FF000000";
  return `<fill><patternFill patternType="solid">` +
    `<fgColor rgb="${argb}"/><bgColor indexed="64"/>` +
    `</patternFill></fill>`;
}

// ═══════════════════════════════════════════════════════════
// 11. Alignment / NumFmt helpers
// ═══════════════════════════════════════════════════════════
function parseAlignmentFromXf(xfEl) {
  const al = firstChild(xfEl, "alignment");
  if (!al) return null;
  const out = {};
  const h = al.getAttribute("horizontal");
  if (h === "left" || h === "center" || h === "right") out.horizontal = h;
  if (al.getAttribute("wrapText") === "1") out.wrapText = true;
  const v = al.getAttribute("vertical");
  if (v) out.vertical = v;
  return Object.keys(out).length ? out : null;
}

const BUILTIN_NUMFMTS = new Map([
  [0, "General"], [1, "0"], [2, "0.00"], [3, "#,##0"], [4, "#,##0.00"],
  [9, "0%"], [10, "0.00%"], [14, "mm-dd-yy"], [49, "@"]
]);

function decimalsFromNumFmt(numFmtId, customFmts) {
  let code = BUILTIN_NUMFMTS.get(numFmtId)
    || (customFmts && customFmts.get(numFmtId)) || null;
  if (!code) return null;
  const m = code.match(/^0\.(0+)$/);
  if (m) return m[1].length;
  if (code === "0.00") return 2;
  return null;
}

// ═══════════════════════════════════════════════════════════
// 12. Border helpers
// ═══════════════════════════════════════════════════════════
const BORDER_EDGES = ["top", "right", "bottom", "left"];

function normalizeBorderDef(b) {
  if (!b || typeof b !== "object") return null;
  const norm = {};
  for (const edge of BORDER_EDGES) {
    const e = b[edge];
    if (!e || !e.style || e.style === "none") continue;
    norm[edge] = { style: String(e.style), color: normColor(e.color) };
  }
  return Object.keys(norm).length ? norm : null;
}

function borderKeyFromDef(def) {
  const parts = [];
  for (const edge of BORDER_EDGES) {
    const e = def[edge];
    parts.push(e ? `${edge}:${e.style}:${e.color}` : `${edge}:`);
  }
  return parts.join("|");
}

function buildBorderXml(def) {
  const edge = (edgeName) => {
    const e = def[edgeName];
    if (!e) return `<${edgeName}/>`;
    const argb = toArgb(e.color) || "FF000000";
    return `<${edgeName} style="${e.style}"><color rgb="${argb}"/></${edgeName}>`;
  };
  return `<border>` +
    edge("left") + edge("right") + edge("top") + edge("bottom") +
    `<diagonal/>` +
    `</border>`;
}

function parseBorderElement(el) {
  const out = {};
  if (!el) return out;
  for (const edge of BORDER_EDGES) {
    const edgeEl = firstChild(el, edge);
    if (!edgeEl) continue;
    const style = edgeEl.getAttribute("style");
    if (!style || style === "none") continue;
    const colorEl = firstChild(edgeEl, "color");
    let color = "#000000";
    if (colorEl) {
      const rgb = colorEl.getAttribute("rgb");
      const fromRgb = fromArgb(rgb);
      if (fromRgb) color = fromRgb;
    }
    out[edge] = { style, color };
  }
  return out;
}

// ═══════════════════════════════════════════════════════════
// 13. parseStylesXml
// ═══════════════════════════════════════════════════════════
function parseStylesXml(stylesFile) {
  const result = {
    fonts: [], fills: [], borders: [], cellXfs: [], dxfs: [],
    customNumFmts: new Map()
  };
  if (!stylesFile) return result;

  let doc;
  try { doc = xmlParse(utf8Decode(stylesFile)); }
  catch { return result; }

  const root = doc.documentElement;

  const numFmtsEl = firstChild(root, "numFmts");
  if (numFmtsEl) {
    for (const nf of children(numFmtsEl, "numFmt")) {
      const id = parseInt(nf.getAttribute("numFmtId") || "0", 10);
      const code = nf.getAttribute("formatCode") || "";
      result.customNumFmts.set(id, code);
    }
  }

  const fontsEl = firstChild(root, "fonts");
  if (fontsEl) for (const f of children(fontsEl, "font")) result.fonts.push(parseFontElement(f));

  const fillsEl = firstChild(root, "fills");
  if (fillsEl) for (const f of children(fillsEl, "fill")) result.fills.push(parseFillElement(f));

  const bordersEl = firstChild(root, "borders");
  if (bordersEl) for (const b of children(bordersEl, "border")) result.borders.push(parseBorderElement(b));

  const cellXfsEl = firstChild(root, "cellXfs");
  if (cellXfsEl) {
    for (const xf of children(cellXfsEl, "xf")) {
      result.cellXfs.push({
        numFmtId: parseInt(xf.getAttribute("numFmtId") || "0", 10),
        fontId: parseInt(xf.getAttribute("fontId") || "0", 10),
        fillId: parseInt(xf.getAttribute("fillId") || "0", 10),
        borderId: parseInt(xf.getAttribute("borderId") || "0", 10),
        alignment: parseAlignmentFromXf(xf)
      });
    }
  }
  const dxfsEl = firstChild(root, "dxfs");
  if (dxfsEl) for (const d of children(dxfsEl, "dxf")) result.dxfs.push(parseDxfElement(d));
  return result;
}

// <dxf> — định dạng riêng cho Conditional Formatting (font/fill dạng gọn)
function parseDxfElement(dxfEl) {
  const st = {};
  const fontEl = firstChild(dxfEl, "font");
  if (fontEl) {
    if (firstChild(fontEl, "b")) st.bold = true;
    if (firstChild(fontEl, "i")) st.italic = true;
    if (firstChild(fontEl, "u")) st.underline = true;
    if (firstChild(fontEl, "strike")) st.strike = true;
    const col = firstChild(fontEl, "color");
    const hex = col && fromArgb(col.getAttribute("rgb"));
    if (hex) st.color = hex;
  }
  const fillEl = firstChild(dxfEl, "fill");
  const pf = fillEl && firstChild(fillEl, "patternFill");
  const fg = pf && firstChild(pf, "fgColor");
  const bgHex = fg && fromArgb(fg.getAttribute("rgb"));
  if (bgHex) st.bg = bgHex;
  return st;
}

// ═══════════════════════════════════════════════════════════
// 14. collectFullStyles
// ═══════════════════════════════════════════════════════════
function collectFullStyles(dataSheets) {
  const fonts = [{ ...DEFAULT_FONT }];
  const fontKeyToIdx = new Map([["||||", 0]]);

  const fills = [null, { patternType: "gray125" }];
  const fillKeyToIdx = new Map([["", 0], ["gray125", 1]]);

  const borders = [null];
  const borderKeyToIdx = new Map([["", 0]]);

  const numFmtCodeToId = new Map();
  let nextNumFmtId = 164;

  const cellXfs = [{ fontId: 0, fillId: 0, borderId: 0, numFmtId: 0, alignment: null }];
  const xfKeyToIdx = new Map([["0|0|0|0||", 0]]);

  const cellToXfIdx = new Map();

  for (const sheet of dataSheets) {
    const formats = sheet.formats || {};
    const bordersData = sheet.borders || {};
    const allAddrs = new Set([...Object.keys(formats), ...Object.keys(bordersData)]);

    for (const addr of allAddrs) {
      const fmt = formats[addr] || {};
      const borderDef = normalizeBorderDef(bordersData[addr]);

      let fontId = 0;
      const hasFont = fmt.bold || fmt.italic || fmt.underline || fmt.strike || fmt.color;
      if (hasFont) {
        const fKey = fontKeyFromFmt(fmt);
        fontId = fontKeyToIdx.get(fKey);
        if (fontId == null) {
          fontId = fonts.length;
          fonts.push(fontDefFromFmt(fmt));
          fontKeyToIdx.set(fKey, fontId);
        }
      }

      let fillId = 0;
      if (fmt.bg) {
        const fKey = String(fmt.bg).toUpperCase();
        fillId = fillKeyToIdx.get(fKey);
        if (fillId == null) {
          fillId = fills.length;
          fills.push({ patternType: "solid", fgColor: normColor(fmt.bg) });
          fillKeyToIdx.set(fKey, fillId);
        }
      }

      let borderId = 0;
      if (borderDef) {
        const bKey = borderKeyFromDef(borderDef);
        borderId = borderKeyToIdx.get(bKey);
        if (borderId == null) {
          borderId = borders.length;
          borders.push(borderDef);
          borderKeyToIdx.set(bKey, borderId);
        }
      }

      let numFmtId = 0;
      if (Number.isInteger(fmt.decimals) && fmt.decimals > 0) {
        const code = "0." + "0".repeat(fmt.decimals);
        numFmtId = numFmtCodeToId.get(code);
        if (numFmtId == null) {
          numFmtId = nextNumFmtId++;
          numFmtCodeToId.set(code, numFmtId);
        }
      }

      let alignment = null;
      if (fmt.align || fmt.wrap) {
        alignment = {};
        if (fmt.align) alignment.horizontal = fmt.align;
        if (fmt.wrap) alignment.wrapText = true;
      }

      const alignKey = alignment
        ? (alignment.horizontal || "") + (alignment.wrapText ? "w" : "")
        : "";
      const xfKey = `${fontId}|${fillId}|${borderId}|${numFmtId}|${alignKey}`;
      let xfId = xfKeyToIdx.get(xfKey);
      if (xfId == null) {
        xfId = cellXfs.length;
        cellXfs.push({ fontId, fillId, borderId, numFmtId, alignment });
        xfKeyToIdx.set(xfKey, xfId);
      }

      cellToXfIdx.set(sheet.name + "!" + addr, xfId);
    }
  }

  return { fonts, fills, borders, cellXfs, numFmtCodeToId, cellToXfIdx };
}

// ═══════════════════════════════════════════════════════════
// 15. buildStylesXml
// ═══════════════════════════════════════════════════════════
function buildStylesXml(styles, dxfs) {
  const { fonts, fills, borders, cellXfs, numFmtCodeToId } = styles;

  let xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
  xml += `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`;

  if (numFmtCodeToId.size > 0) {
    xml += `<numFmts count="${numFmtCodeToId.size}">`;
    for (const [code, id] of numFmtCodeToId) {
      xml += `<numFmt numFmtId="${id}" formatCode="${xmlEscape(code)}"/>`;
    }
    xml += `</numFmts>`;
  }

  xml += `<fonts count="${fonts.length}">`;
  for (const f of fonts) xml += buildFontXml(f);
  xml += `</fonts>`;

  xml += `<fills count="${fills.length}">`;
  for (const f of fills) xml += buildFillXml(f);
  xml += `</fills>`;

  xml += `<borders count="${borders.length}">`;
  xml += `<border><left/><right/><top/><bottom/><diagonal/></border>`;
  for (let i = 1; i < borders.length; i++) xml += buildBorderXml(borders[i]);
  xml += `</borders>`;

  xml += `<cellStyleXfs count="1">`;
  xml += `<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>`;
  xml += `</cellStyleXfs>`;

  xml += `<cellXfs count="${cellXfs.length}">`;
  for (const xf of cellXfs) {
    const attrs = [
      `numFmtId="${xf.numFmtId}"`,
      `fontId="${xf.fontId}"`,
      `fillId="${xf.fillId}"`,
      `borderId="${xf.borderId}"`,
      `xfId="0"`
    ];
    if (xf.fontId > 0) attrs.push(`applyFont="1"`);
    if (xf.fillId > 0) attrs.push(`applyFill="1"`);
    if (xf.borderId > 0) attrs.push(`applyBorder="1"`);
    if (xf.numFmtId > 0) attrs.push(`applyNumberFormat="1"`);

    let xfXml = `<xf ${attrs.join(" ")}`;
    if (xf.alignment && Object.keys(xf.alignment).length > 0) {
      xfXml += ` applyAlignment="1">`;
      const al = xf.alignment;
      const alAttrs = [];
      if (al.horizontal) alAttrs.push(`horizontal="${al.horizontal}"`);
      if (al.wrapText) alAttrs.push(`wrapText="1"`);
      if (al.vertical) alAttrs.push(`vertical="${al.vertical}"`);
      xfXml += `<alignment ${alAttrs.join(" ")}/>`;
      xfXml += `</xf>`;
    } else {
      xfXml += `/>`;
    }
    xml += xfXml;
  }
  xml += `</cellXfs>`;

  if (dxfs && dxfs.length > 0) xml += buildDxfsXml(dxfs);
  else xml += `<dxfs count="0"/>`;

  xml += `</styleSheet>`;
  return xml;
}

// ═══════════════════════════════════════════════════════════
// 16. Merge cells
// ═══════════════════════════════════════════════════════════
function buildMergeCellsXml(sheet) {
  const merges = Array.isArray(sheet.mergeCells) ? sheet.mergeCells : [];
  if (!merges.length) return "";
  const valid = [];
  for (const m of merges) {
    try {
      const p = parseRange(m);
      if (p.r1 === p.r2 && p.c1 === p.c2) continue;
      valid.push(`${makeAddr(p.r1, p.c1)}:${makeAddr(p.r2, p.c2)}`);
    } catch { /* skip */ }
  }
  if (!valid.length) return "";
  return `<mergeCells count="${valid.length}">` +
    valid.map(r => `<mergeCell ref="${xmlEscape(r)}"/>`).join("") +
    `</mergeCells>`;
}

// ═══════════════════════════════════════════════════════════
// 17. Data validations
// ═══════════════════════════════════════════════════════════
function buildDataValidationsXml(sheet) {
  const validations = sheet.validations || {};
  const entries = Object.entries(validations);
  if (!entries.length) return "";
  const items = [];

  for (const [addr, v] of entries) {
    if (!v || !v.type) continue;
    const sqref = xmlEscape(addr);
    let xml = "";

    switch (v.type) {
      case "list": {
        const listStr = (v.values || [])
          .map(x => String(x).replace(/"/g, '""'))
          .join(",");
        xml = `<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${sqref}">` +
          `<formula1>"${xmlEscape(listStr)}"</formula1>` +
          `</dataValidation>`;
        break;
      }
      case "number": {
        let operator, f1, f2 = "";
        if (v.min != null && v.max != null) {
          operator = "between"; f1 = String(v.min); f2 = String(v.max);
        } else if (v.min != null) {
          operator = "greaterThanOrEqual"; f1 = String(v.min);
        } else if (v.max != null) {
          operator = "lessThanOrEqual"; f1 = String(v.max);
        } else break;
        xml = `<dataValidation type="decimal" operator="${operator}" allowBlank="1" showErrorMessage="1" sqref="${sqref}">` +
          `<formula1>${xmlEscape(f1)}</formula1>` +
          (f2 ? `<formula2>${xmlEscape(f2)}</formula2>` : "") +
          `</dataValidation>`;
        break;
      }
      case "text": {
        let operator, f1, f2 = "";
        if (v.minLen != null && v.maxLen != null) {
          operator = "between"; f1 = String(v.minLen); f2 = String(v.maxLen);
        } else if (v.minLen != null) {
          operator = "greaterThanOrEqual"; f1 = String(v.minLen);
        } else if (v.maxLen != null) {
          operator = "lessThanOrEqual"; f1 = String(v.maxLen);
        } else break;
        xml = `<dataValidation type="textLength" operator="${operator}" allowBlank="1" showErrorMessage="1" sqref="${sqref}">` +
          `<formula1>${xmlEscape(f1)}</formula1>` +
          (f2 ? `<formula2>${xmlEscape(f2)}</formula2>` : "") +
          `</dataValidation>`;
        break;
      }
      case "custom": {
        const expr = String(v.expr || "").replace(/^\s*\{\{|\}\}\s*$/g, "").trim();
        if (!expr) break;
        xml = `<dataValidation type="custom" allowBlank="1" showErrorMessage="1" sqref="${sqref}">` +
          `<formula1>${xmlEscape(expr)}</formula1>` +
          `</dataValidation>`;
        break;
      }
    }
    if (xml) items.push(xml);
  }

  if (!items.length) return "";
  return `<dataValidations count="${items.length}">${items.join("")}</dataValidations>`;
}

// ═══════════════════════════════════════════════════════════
// 18. Conditional format + dxfs
// ═══════════════════════════════════════════════════════════
function collectConditionalFormats(dataSheets) {
  const dxfs = [];
  const dxfMap = new Map();
  const perSheet = new Map();

  for (const sheet of dataSheets) {
    const list = [];
    for (const fmt of sheet.conditionalFormats || []) {
      const style = fmt.style || {};
      const styleKey = JSON.stringify({
        bg: style.bg || null,
        color: style.color || null,
        bold: !!style.bold,
        italic: !!style.italic,
        underline: !!style.underline,
        strike: !!style.strike
      });
      const kind = String((fmt.cond || {}).type || "");
      // dataBar/colorScale/iconSet mang màu TRONG rule -> không cần dxf nếu
      // người dùng không đặt thêm định dạng chữ/nền.
      const bare = CF_VISUAL_KINDS.has(kind) && !style.bg && !style.color &&
        !style.bold && !style.italic && !style.underline && !style.strike;
      let dxfId;
      if (bare) dxfId = -1;
      else if (dxfMap.has(styleKey)) dxfId = dxfMap.get(styleKey);
      else {
        dxfId = dxfs.length;
        dxfs.push(style);
        dxfMap.set(styleKey, dxfId);
      }
      list.push({ fmt, dxfId });
    }
    perSheet.set(sheet.name, list);
  }
  return { dxfs, perSheet };
}

function buildDxfsXml(dxfs) {
  if (!dxfs.length) return "";
  let xml = `<dxfs count="${dxfs.length}">`;
  for (const st of dxfs) {
    xml += "<dxf>";
    const fontParts = [];
    if (st.bold) fontParts.push("<b/>");
    if (st.italic) fontParts.push("<i/>");
    if (st.underline) fontParts.push("<u/>");
    if (st.strike) fontParts.push("<strike/>");
    if (st.color) {
      const argb = toArgb(st.color);
      if (argb) fontParts.push(`<color rgb="${argb}"/>`);
    }
    if (fontParts.length) xml += `<font>${fontParts.join("")}</font>`;
    if (st.bg) {
      const argb = toArgb(st.bg);
      if (argb) {
        xml += `<fill><patternFill patternType="solid">` +
          `<fgColor rgb="${argb}"/><bgColor rgb="${argb}"/>` +
          `</patternFill></fill>`;
      }
    }
    xml += "</dxf>";
  }
  xml += "</dxfs>";
  return xml;
}

// Kiểu rule tự chứa hình (thanh/thang/biểu tượng) — không phụ thuộc dxf.
const CF_VISUAL_KINDS = new Set(["dataBar", "colorScale", "iconSet"]);

function cfvoXml(cfvo, fallbackType) {
  const type = (cfvo && cfvo.type) || fallbackType || "min";
  if (type === "auto") return `<cfvo type="${fallbackType === "max" ? "max" : "min"}"/>`;
  const raw = cfvo && cfvo.val;
  const val = raw === null || raw === undefined || raw === "" ? "" : ` val="${xmlEscape(String(raw))}"`;
  return `<cfvo type="${type}"${val}/>`;
}

function cfColorXml(hex) {
  return `<color rgb="${toArgb(hex) || "FF000000"}"/>`;
}

// ── Đọc lại rule trực quan (dataBar/colorScale/iconSet) từ <cfRule> ──
function cfvoFromEl(el, fallbackType) {
  if (!el) return { type: fallbackType || "num" };
  const type = el.getAttribute("type") || fallbackType || "num";
  const raw = el.getAttribute("val");
  const out = { type };
  if (raw !== null && raw !== "") {
    const n = Number(raw);
    out.val = Number.isFinite(n) ? n : raw;
  }
  if (el.getAttribute("gte") === "0") out.gte = false;
  return out;
}

function readColorsOf(container) {
  const out = [];
  for (const c of children(container, "color")) {
    const hex = fromArgb(c.getAttribute("rgb"));
    if (hex) out.push(hex);
  }
  return out;
}

function readCfVisualCond(rule, type) {
  if (type === "dataBar") {
    const db = firstChild(rule, "dataBar");
    if (!db) return null;
    const cfvos = children(db, "cfvo");
    const colors = readColorsOf(db);
    return {
      type: "dataBar",
      min: cfvoFromEl(cfvos[0], "min"),
      max: cfvoFromEl(cfvos[1], "max"),
      color: colors[0] || "#638ec6"
    };
  }
  if (type === "colorScale") {
    const cs = firstChild(rule, "colorScale");
    if (!cs) return null;
    const cfvos = children(cs, "cfvo").map(cfvoFromEl);
    const colors = readColorsOf(cs);
    if (cfvos.length < 2) return null;
    return {
      type: "colorScale",
      stops: cfvos.map((v, i) => ({ ...v, color: colors[i] || (i === 0 ? "#f8696b" : "#63be7b") }))
    };
  }
  if (type === "iconSet") {
    const is = firstChild(rule, "iconSet");
    if (!is) return null;
    const setName = is.getAttribute("iconSet") || "3Arrows";
    return {
      type: "iconSet",
      set: setName,
      thresholds: children(is, "cfvo").map(cfvoFromEl),
      reverse: is.getAttribute("reverse") === "1",
      showValue: is.getAttribute("showValue") !== "0"
    };
  }
  return null;
}

function buildConditionalFormattingXml(cfList) {
  if (!cfList.length) return "";
  const byRange = new Map();
  let priority = 1;

  for (const { fmt, dxfId } of cfList) {
    const range = fmt.range || "";
    if (!range) continue;
    if (!byRange.has(range)) byRange.set(range, []);
    byRange.get(range).push({ fmt, dxfId, priority: priority++ });
  }

  let xml = "";
  for (const [range, rules] of byRange) {
    const sqref = xmlEscape(range);
    xml += `<conditionalFormatting sqref="${sqref}">`;
    const firstCell = xmlEscape(range.split(":")[0]);

    for (const { fmt, dxfId, priority: pri } of rules) {
      const c = fmt.cond || {};
      const dxfAttr = dxfId >= 0 ? ` dxfId="${dxfId}"` : "";
      const stopAttr = fmt.stopIfTrue ? ` stopIfTrue="1"` : "";
      const head = (type) => `<cfRule type="${type}"${dxfAttr} priority="${pri}"${stopAttr}`;

      if (c.type === "cellIs" || c.type === "cell") {
        const opMap = {
          ">": "greaterThan", "<": "lessThan",
          ">=": "greaterThanOrEqual", "<=": "lessThanOrEqual",
          "==": "equal", "=": "equal", "!=": "notEqual", "<>": "notEqual",
          "between": "between", "notBetween": "notBetween",
          "contains": "contains", "beginsWith": "beginsWith", "endsWith": "endsWith"
        };
        const ooxmlOp = opMap[c.op] || "equal";
        const txt = String(c.value ?? "");
        if (ooxmlOp === "contains" || ooxmlOp === "beginsWith" || ooxmlOp === "endsWith") {
          // Excel dùng rule riêng cho thao tác chuỗi (text= + công thức tương ứng)
          const ruleType = ooxmlOp === "contains" ? "containsText" : ooxmlOp;
          const e = xmlEscape(txt);
          const formula = ooxmlOp === "contains"
            ? `NOT(ISERROR(SEARCH("${e}",${firstCell})))`
            : ooxmlOp === "beginsWith"
              ? `LEFT(${firstCell},${txt.length})="${e}"`
              : `RIGHT(${firstCell},${txt.length})="${e}"`;
          xml += `${head(ruleType)} operator="${ooxmlOp}" text="${e}">` +
            `<formula>${formula}</formula></cfRule>`;
        } else if (ooxmlOp === "between" || ooxmlOp === "notBetween") {
          xml += `${head("cellIs")} operator="${ooxmlOp}">` +
            `<formula>${xmlEscape(String(c.value ?? 0))}</formula>` +
            `<formula>${xmlEscape(String(c.value2 ?? 0))}</formula>` +
            `</cfRule>`;
        } else {
          xml += `${head("cellIs")} operator="${ooxmlOp}">` +
            `<formula>${xmlEscape(String(c.value ?? 0))}</formula>` +
            `</cfRule>`;
        }
      } else if (c.type === "contains") {
        const needle = String(c.value ?? "");
        xml += `${head("containsText")} operator="containsText" text="${xmlEscape(needle)}">` +
          `<formula>NOT(ISERROR(SEARCH("${xmlEscape(needle)}",${firstCell})))</formula>` +
          `</cfRule>`;
      } else if (c.type === "custom") {
        const expr = String(c.expr || "").replace(/^\s*\{\{|\}\}\s*$/g, "").trim();
        if (!expr) continue;
        xml += `${head("expression")}>` +
          `<formula>${xmlEscape(expr)}</formula>` +
          `</cfRule>`;
      } else if (c.type === "top10") {
        const rank = Number(c.val) || 10;
        const attrs = [
          c.percent ? ` percent="1"` : "",
          c.dir === "bottom" ? ` bottom="1"` : "",
          ` rank="${rank}"`
        ].join("");
        xml += `${head("top10")}${attrs}/>`;
      } else if (c.type === "average") {
        if (c.dir === "equal") {
          // Excel không có rule "bằng trung bình" -> phát ra expression
          const rng = xmlEscape(range);
          xml += `${head("expression")}><formula>${firstCell}=AVERAGE(${rng})</formula></cfRule>`;
        } else {
          const attrs = [
            ` aboveAverage="${c.dir === "below" ? 0 : 1}"`,
            Number(c.stdevs) ? ` stdDev="${Number(c.stdevs)}"` : "",
            c.inclusive ? ` equalAverage="1"` : ""
          ].join("");
          xml += `${head("aboveAverage")}${attrs}/>`;
        }
      } else if (c.type === "duplicate") {
        xml += `${head(c.mode === "unique" ? "uniqueValues" : "duplicateValues")}/>`;
      } else if (c.type === "dataBar") {
        xml += `${head("dataBar")}><dataBar>` +
          cfvoXml(c.min, "min") + cfvoXml(c.max, "max") +
          cfColorXml(c.color || "#638ec6") +
          `</dataBar></cfRule>`;
      } else if (c.type === "colorScale") {
        const stops = (c.stops && c.stops.length ? c.stops : [
          { type: "min", color: "#f8696b" }, { type: "max", color: "#63be7b" }
        ]);
        xml += `${head("colorScale")}><colorScale>` +
          stops.map((s, i) => cfvoXml(s, i === 0 ? "min" : i === stops.length - 1 ? "max" : "percentile")).join("") +
          stops.map(s => cfColorXml(s.color)).join("") +
          `</colorScale></cfRule>`;
      } else if (c.type === "iconSet") {
        const setName = c.set || "3Arrows";
        const n = /^(3|4|5)/.test(setName) ? Number(setName[0]) : 3;
        const ths = (c.thresholds && c.thresholds.length === n)
          ? c.thresholds
          : Array.from({ length: n }, (_, i) => ({ type: "percent", val: Math.round(i * 100 / n) }));
        const extra = [
          ` iconSet="${xmlEscape(setName)}"`,
          c.reverse ? ` reverse="1"` : "",
          c.showValue === false ? ` showValue="0"` : ""
        ].join("");
        xml += `${head("iconSet")}><iconSet${extra}>` +
          ths.map((t, i) => cfvoXml(t, i === 0 ? "min" : "percent")).join("") +
          `</iconSet></cfRule>`;
      }
    }
    xml += `</conditionalFormatting>`;
  }
  return xml;
}

// ═══════════════════════════════════════════════════════════
// 19. readXLSX
// ═══════════════════════════════════════════════════════════
export async function readXLSX(arrayBuffer, opts = {}) {
  const onProgress = typeof opts.onProgress === "function" ? opts.onProgress : null;
  const maxUncompressed = opts.maxUncompressed;

  _emitProgress(onProgress, "unzip", 0, 1);
  const files = await unzip(arrayBuffer, { onProgress, maxUncompressed });
  _emitProgress(onProgress, "unzip", 1, 1);

  // 19.1. sharedStrings
  const sharedStrings = [];
  const ssFile = files.get("xl/sharedStrings.xml");
  if (ssFile) {
    const doc = xmlParse(utf8Decode(ssFile));
    for (const si of children(doc.documentElement, "si")) {
      let text = "";
      const t = firstChild(si, "t");
      if (t) text = t.textContent;
      else {
        for (const r of children(si, "r")) {
          const rt = firstChild(r, "t");
          if (rt) text += rt.textContent;
        }
      }
      sharedStrings.push(text);
    }
  }

  const styles = parseStylesXml(files.get("xl/styles.xml"));

  const wbFile = files.get("xl/workbook.xml");
  if (!wbFile) throw new RpaError(ErrCode.DATA, "XLSX: thiếu xl/workbook.xml");
  const wbDoc = xmlParse(utf8Decode(wbFile));
  const wbRoot = wbDoc.documentElement;

  const sheetsEl = firstChild(wbRoot, "sheets");
  const sheetEntries = [];
  if (sheetsEl) {
    for (const sh of children(sheetsEl, "sheet")) {
      let rid = null;
      for (const attr of sh.attributes) {
        if (attr.localName === "id") { rid = attr.value; break; }
      }
      sheetEntries.push({ name: sh.getAttribute("name") || "Sheet", rid });
    }
  }

  const relsMap = new Map();
  const relsFile = files.get("xl/_rels/workbook.xml.rels");
  if (relsFile) {
    const doc = xmlParse(utf8Decode(relsFile));
    for (const rel of children(doc.documentElement, "Relationship")) {
      relsMap.set(rel.getAttribute("Id"), rel.getAttribute("Target"));
    }
  }

  const workbook = { activeSheet: null, sheets: [], namedRanges: {} };
  const totalSheets = sheetEntries.length;
  let sheetIdx = 0;

  for (const { name, rid } of sheetEntries) {
    sheetIdx++;
    _emitProgress(onProgress, "parse", sheetIdx, totalSheets);

    let target = relsMap.get(rid);
    if (!target) continue;
    if (!target.startsWith("xl/")) {
      target = target.startsWith("/") ? target.slice(1) : ("xl/" + target);
    }
    const shFile = files.get(target);
    if (!shFile) continue;

    const sheet = {
      name, rows: 100, cols: 26, hasHeader: false,
      cells: {}, formats: {}, filters: {},
      colWidths: {}, rowHeights: {},
      mergeCells: [], comments: {},
      conditionalFormats: [], validations: {},
      freezeTopRow: false, freezeFirstCol: false,
      showGridlines: true, isDoc: false,
      borders: {},
      tables: [],
      sparklines: []
    };

    const shDoc = xmlParse(utf8Decode(shFile));
    const shRoot = shDoc.documentElement;
    const sheetData = firstChild(shRoot, "sheetData");

    let maxRow = 0, maxCol = 0;

    if (sheetData) {
      for (const rowEl of children(sheetData, "row")) {
        for (const c of children(rowEl, "c")) {
          const ref = c.getAttribute("r");
          if (!ref) continue;
          const m = /^([A-Z]+)(\d+)$/.exec(ref);
          if (!m) continue;
          const col = colToNum(m[1]);
          const row = parseInt(m[2], 10) - 1;
          if (row > maxRow) maxRow = row;
          if (col > maxCol) maxCol = col;
          const addr = makeAddr(row, col);

          const t = c.getAttribute("t") || "";
          const vEl = firstChild(c, "v");
          const isEl = firstChild(c, "is");
          const fEl = firstChild(c, "f");

          let value = null;
          if (t === "s" && vEl) {
            const idx = parseInt(vEl.textContent, 10);
            value = sharedStrings[idx] ?? "";
          } else if (t === "inlineStr" && isEl) {
            value = firstChild(isEl, "t")?.textContent ?? "";
          } else if (t === "b" && vEl) {
            value = vEl.textContent === "1";
          } else if ((t === "str" || t === "e") && vEl) {
            value = vEl.textContent;
          } else if (vEl) {
            const n = Number(vEl.textContent);
            value = Number.isFinite(n) ? n : vEl.textContent;
          }

          if (fEl && fEl.textContent) value = "=" + fEl.textContent;
          if (value !== null && value !== "") sheet.cells[addr] = value;

          const sAttr = c.getAttribute("s");
          if (sAttr != null) {
            const xfIdx = parseInt(sAttr, 10);
            if (Number.isFinite(xfIdx) && xfIdx > 0 && xfIdx < styles.cellXfs.length) {
              const xf = styles.cellXfs[xfIdx];
              const fmt = {};

              if (xf.fontId > 0 && xf.fontId < styles.fonts.length) {
                const font = styles.fonts[xf.fontId];
                if (font.bold) fmt.bold = true;
                if (font.italic) fmt.italic = true;
                if (font.underline) fmt.underline = true;
                if (font.strike) fmt.strike = true;
                if (font.color) fmt.color = font.color;
              }
              if (xf.fillId > 0 && xf.fillId < styles.fills.length) {
                const fill = styles.fills[xf.fillId];
                if (fill && fill.fgColor) fmt.bg = fill.fgColor;
              }
              if (xf.alignment) {
                if (xf.alignment.horizontal) fmt.align = xf.alignment.horizontal;
                if (xf.alignment.wrapText) fmt.wrap = true;
              }
              if (xf.numFmtId > 0) {
                const decimals = decimalsFromNumFmt(xf.numFmtId, styles.customNumFmts);
                if (decimals != null && decimals > 0) fmt.decimals = decimals;
              }

              if (Object.keys(fmt).length > 0) sheet.formats[addr] = fmt;

              if (xf.borderId > 0 && xf.borderId < styles.borders.length) {
                const bd = styles.borders[xf.borderId];
                if (bd && Object.keys(bd).length > 0) sheet.borders[addr] = bd;
              }
            }
          }
        }
      }
    }

    sheet.rows = Math.max(20, maxRow + 5);
    sheet.cols = Math.max(5, maxCol + 2);

    const mergeEl = firstChild(shRoot, "mergeCells");
    if (mergeEl) {
      for (const mc of children(mergeEl, "mergeCell")) {
        const ref = mc.getAttribute("ref");
        if (ref) sheet.mergeCells.push(ref);
      }
    }

    const dvEl = firstChild(shRoot, "dataValidations");
    if (dvEl) {
      for (const dv of children(dvEl, "dataValidation")) {
        const sqref = dv.getAttribute("sqref") || "";
        const type = dv.getAttribute("type") || "";
        const operator = dv.getAttribute("operator") || "";
        const f1 = firstChild(dv, "formula1")?.textContent || "";
        const f2 = firstChild(dv, "formula2")?.textContent || "";
        const addr = sqref.split(/\s+/)[0].split(":")[0];
        if (!addr) continue;

        let v = null;
        if (type === "list") {
          const raw = f1.replace(/^"|"$/g, "");
          v = { type: "list", values: raw.split(",").map(s => s.trim()) };
        } else if (type === "decimal" || type === "whole") {
          v = { type: "number" };
          if (operator === "between") { v.min = Number(f1); v.max = Number(f2); }
          else if (operator === "greaterThanOrEqual") v.min = Number(f1);
          else if (operator === "lessThanOrEqual") v.max = Number(f1);
          else if (operator === "greaterThan") v.min = Number(f1) + 1;
          else if (operator === "lessThan") v.max = Number(f1) - 1;
        } else if (type === "textLength") {
          v = { type: "text" };
          if (operator === "between") { v.minLen = Number(f1); v.maxLen = Number(f2); }
          else if (operator === "greaterThanOrEqual") v.minLen = Number(f1);
          else if (operator === "lessThanOrEqual") v.maxLen = Number(f1);
        } else if (type === "custom") {
          v = { type: "custom", expr: "{{ " + f1 + " }}" };
        }
        if (v) sheet.validations[addr] = v;
      }
    }

    const cfEls = children(shRoot, "conditionalFormatting");
    for (const cfEl of cfEls) {
      const sqref = cfEl.getAttribute("sqref") || "";
      // priority="1" là cao nhất -> đứng đầu mảng rule của ta
      const ruleEls = children(cfEl, "cfRule").slice().sort((a, b) => {
        const pa = parseInt(a.getAttribute("priority") || "0", 10) || 0;
        const pb = parseInt(b.getAttribute("priority") || "0", 10) || 0;
        return pa - pb;
      });
      for (const rule of ruleEls) {
        const type = rule.getAttribute("type") || "";
        const operator = rule.getAttribute("operator") || "";
        const textAttr = rule.getAttribute("text") || "";
        const formulas = children(rule, "formula").map(f => f.textContent);
        const f1 = formulas[0] || "";

        let cond;
        if (type === "cellIs") {
          const opMap = {
            greaterThan: ">", lessThan: "<",
            greaterThanOrEqual: ">=", lessThanOrEqual: "<=",
            equal: "==", notEqual: "!=", between: "between", notBetween: "notBetween",
            contains: "contains", beginsWith: "beginsWith", endsWith: "endsWith"
          };
          cond = { type: "cellIs", op: opMap[operator] || "==", value: f1 };
          if (operator === "between" || operator === "notBetween") {
            cond.value2 = formulas[1] || "";
          }
        } else if (type === "containsText") {
          cond = { type: "contains", value: textAttr || "" };
        } else if (type === "beginsWith" || type === "endsWith") {
          cond = { type: "cellIs", op: type, value: textAttr || "" };
        } else if (type === "expression") {
          cond = { type: "custom", expr: "{{ " + f1 + " }}" };
        } else if (type === "top10") {
          cond = {
            type: "top10",
            dir: rule.getAttribute("bottom") === "1" ? "bottom" : "top",
            percent: rule.getAttribute("percent") === "1",
            val: parseInt(rule.getAttribute("rank") || "10", 10) || 10
          };
        } else if (type === "aboveAverage") {
          const sd = parseInt(rule.getAttribute("stdDev") || "0", 10) || 0;
          cond = {
            type: "average",
            dir: rule.getAttribute("aboveAverage") === "0" ? "below" : "above",
            stdevs: sd,
            inclusive: rule.getAttribute("equalAverage") === "1"
          };
        } else if (type === "duplicateValues" || type === "uniqueValues") {
          cond = { type: "duplicate", mode: type === "uniqueValues" ? "unique" : "duplicate" };
        } else {
          cond = readCfVisualCond(rule, type);
        }

        if (!cond) continue;
        const dxfIdx = parseInt(rule.getAttribute("dxfId"), 10);
        sheet.conditionalFormats.push({
          id: "cf-" + Math.random().toString(36).slice(2, 10),
          range: sqref,
          cond,
          style: (Number.isInteger(dxfIdx) && styles.dxfs[dxfIdx]) ? styles.dxfs[dxfIdx] : {},
          stopIfTrue: rule.getAttribute("stopIfTrue") === "1"
        });
      }
    }

    const sheetViews = firstChild(shRoot, "sheetViews");
    if (sheetViews) {
      const sv = firstChild(sheetViews, "sheetView");
      if (sv) {
        const pane = firstChild(sv, "pane");
        if (pane) {
          if (parseInt(pane.getAttribute("ySplit") || "0", 10) > 0) sheet.freezeTopRow = true;
          if (parseInt(pane.getAttribute("xSplit") || "0", 10) > 0) sheet.freezeFirstCol = true;
        }
      }
    }

    // ⭐ v3.106: đọc Excel Tables qua tableParts + worksheet rels
    const tablePartsEl = firstChild(shRoot, "tableParts");
    if (tablePartsEl) {
      const slash = target.lastIndexOf("/");
      const wsRelsPath = target.slice(0, slash) + "/_rels/" + target.slice(slash + 1) + ".rels";
      const tableRidMap = new Map();
      const wsRelsFile = files.get(wsRelsPath);
      if (wsRelsFile) {
        const rDoc = xmlParse(utf8Decode(wsRelsFile));
        for (const rel of children(rDoc.documentElement, "Relationship")) {
          if (String(rel.getAttribute("Type") || "").endsWith("/table")) {
            tableRidMap.set(rel.getAttribute("Id"), rel.getAttribute("Target"));
          }
        }
      }
      for (const tp of children(tablePartsEl, "tablePart")) {
        let rid = null;
        for (const attr of tp.attributes) {
          if (attr.localName === "id") { rid = attr.value; break; }
        }
        const tTarget = tableRidMap.get(rid);
        if (!tTarget) continue;
        const segs = (target.slice(0, slash) + "/" + tTarget).split("/");
        const stack = [];
        for (const seg of segs) {
          if (seg === "..") stack.pop();
          else if (seg && seg !== ".") stack.push(seg);
        }
        const tFile = files.get(stack.join("/"));
        if (!tFile) continue;
        const tRoot = xmlParse(utf8Decode(tFile)).documentElement;
        const tRef = tRoot.getAttribute("ref");
        if (!tRef) continue;
        const cols = [];
        const tcs = firstChild(tRoot, "tableColumns");
        if (tcs) {
          for (const tc of children(tcs, "tableColumn")) {
            cols.push({
              name: tc.getAttribute("name") || ("Column" + (cols.length + 1)),
              fn: tc.getAttribute("totalsRowFunction") || null
            });
          }
        }
        const tsi = firstChild(tRoot, "tableStyleInfo");
        sheet.tables.push({
          id: "tbl-xlsx-" + (tRoot.getAttribute("id") || sheet.tables.length + 1) + "-" + Math.random().toString(36).slice(2, 8),
          name: tRoot.getAttribute("displayName") || tRoot.getAttribute("name") || ("Table" + (sheet.tables.length + 1)),
          ref: tRef,
          headerRowCount: tRoot.getAttribute("headerRowCount") === "0" ? 0 : 1,
          totalsRowCount: parseInt(tRoot.getAttribute("totalsRowCount") || "0", 10) > 0 ? 1 : 0,
          columns: cols,
          style: (tsi && tsi.getAttribute("name")) || "TableStyleMedium2",
          showRowStripes: !tsi || tsi.getAttribute("showRowStripes") !== "0",
          showColumnStripes: !!tsi && tsi.getAttribute("showColumnStripes") === "1",
          showFirstColumn: !!tsi && tsi.getAttribute("showFirstColumn") === "1",
          showLastColumn: !!tsi && tsi.getAttribute("showLastColumn") === "1",
          showFilterButton: !!firstChild(tRoot, "autoFilter")
        });
      }
    }

    // ⭐ v3.107: Sparklines — extLst/x14:sparklineGroups
    readSparklineGroups(shRoot, sheet);

    workbook.sheets.push(sheet);
  }

  if (workbook.sheets.length > 0) {
    workbook.activeSheet = workbook.sheets[0].name;
    const bvEl = firstChild(wbRoot, "bookViews");
    if (bvEl) {
      const wbv = firstChild(bvEl, "workbookView");
      if (wbv) {
        const activeTab = parseInt(wbv.getAttribute("activeTab") || "0", 10);
        if (workbook.sheets[activeTab]) workbook.activeSheet = workbook.sheets[activeTab].name;
      }
    }
  }

  _emitProgress(onProgress, "done", 1, 1);
  return workbook;
}

// ═══════════════════════════════════════════════════════════
// 20. writeXLSX
// ═══════════════════════════════════════════════════════════
// ⭐ v3.107: Sparklines — worksheet extLst/x14:sparklineGroups (Excel 2010+)
const SPK_EXT_URI = "{05C60535-1F16-4fd2-B633-F4F36F0B64E0}";
const SPK_COLOR_KEYS = ["series", "negative", "axis", "markers", "first", "last", "high", "low"];

function stripSparklineSheet(f, sheetName) {
  const s = String(f).trim();
  if (!s.includes("!")) return s;
  let name, rest;
  if (s.startsWith("'")) {
    let j = 1;
    while (j < s.length) {
      if (s[j] === "'" && s[j + 1] === "'") { j += 2; continue; }
      if (s[j] === "'") break;
      j++;
    }
    name = s.slice(1, j).replace(/''/g, "'");
    rest = s.slice(j + 2);
  } else {
    const i = s.indexOf("!");
    name = s.slice(0, i);
    rest = s.slice(i + 1);
  }
  return name === sheetName ? rest : null; // v1: chỉ dữ liệu cùng sheet
}

function readSparklineGroups(shRoot, sheet) {
  const extLst = firstChild(shRoot, "extLst");
  if (!extLst) return;
  for (const ext of children(extLst, "ext")) {
    if (ext.getAttribute("uri") !== SPK_EXT_URI) continue;
    const groupsEl = firstChild(ext, "sparklineGroups");
    if (!groupsEl) continue;
    for (const gEl of children(groupsEl, "sparklineGroup")) {
      const spksEl = firstChild(gEl, "sparklines");
      if (!spksEl) continue;
      const items = [];
      for (const sp of children(spksEl, "sparkline")) {
        const fEl = firstChild(sp, "f");
        const sqEl = firstChild(sp, "sqref");
        if (!fEl || !sqEl) continue;
        const data = stripSparklineSheet(fEl.textContent, sheet.name);
        if (!data) continue;
        items.push({ data, cell: sqEl.textContent.trim().split(/\s+/)[0] });
      }
      if (!items.length) continue;
      const colors = {};
      for (const k of SPK_COLOR_KEYS) {
        const el = firstChild(gEl, "color" + k[0].toUpperCase() + k.slice(1));
        const hex = el ? fromArgb(el.getAttribute("rgb")) : null;
        if (hex) colors[k] = hex;
      }
      const flag = (a) => { const v = gEl.getAttribute(a); return v === "1" || v === "true"; };
      const num = (a) => { const v = parseFloat(gEl.getAttribute(a)); return Number.isFinite(v) ? v : null; };
      const g = normalizeSparklineGroup({
        id: `spk-x-${sheet.sparklines.length + 1}`,
        type: gEl.getAttribute("type") || "line",
        items, colors,
        markers: flag("markers"), high: flag("high"), low: flag("low"),
        first: flag("first"), last: flag("last"), negative: flag("negative"),
        displayXAxis: flag("displayXAxis"), displayHidden: flag("displayHidden"),
        rightToLeft: flag("rightToLeft"),
        emptyCells: gEl.getAttribute("displayEmptyCellsAs") || "gap",
        minAxisType: gEl.getAttribute("minAxisType") || "individual",
        maxAxisType: gEl.getAttribute("maxAxisType") || "individual",
        manualMin: num("manualMin"), manualMax: num("manualMax"),
        lineWeight: num("lineWeight")
      });
      if (g) sheet.sparklines.push(g);
    }
  }
}

function buildSparklinesExtXml(sheet) {
  const groups = Array.isArray(sheet.sparklines) ? sheet.sparklines : [];
  if (!groups.length) return "";
  let xml = `<extLst><ext uri="${SPK_EXT_URI}" xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main">`;
  xml += `<x14:sparklineGroups xmlns:xm="http://schemas.microsoft.com/office/excel/2006/main">`;
  for (const g of groups) {
    const attrs = [`type="${g.type}"`, `lineWeight="${g.lineWeight}"`, `displayEmptyCellsAs="${g.emptyCells}"`];
    for (const f of ["markers", "high", "low", "first", "last", "negative", "displayXAxis", "displayHidden", "rightToLeft"]) {
      if (g[f]) attrs.push(`${f}="1"`);
    }
    if (g.minAxisType !== "individual") attrs.push(`minAxisType="${g.minAxisType}"`);
    if (g.maxAxisType !== "individual") attrs.push(`maxAxisType="${g.maxAxisType}"`);
    if (g.manualMin != null) attrs.push(`manualMin="${g.manualMin}"`);
    if (g.manualMax != null) attrs.push(`manualMax="${g.manualMax}"`);
    xml += `<x14:sparklineGroup ${attrs.join(" ")}>`;
    for (const k of SPK_COLOR_KEYS) {
      xml += `<x14:color${k[0].toUpperCase() + k.slice(1)} rgb="${toArgb(g.colors && g.colors[k]) || "FF000000"}"/>`;
    }
    xml += `<x14:sparklines>`;
    for (const it of g.items) {
      xml += `<x14:sparkline><xm:f>${xmlEscape(sheetTokenText(sheet.name) + "!" + it.data)}</xm:f><xm:sqref>${xmlEscape(it.cell)}</xm:sqref></x14:sparkline>`;
    }
    xml += `</x14:sparklines></x14:sparklineGroup>`;
  }
  xml += `</x14:sparklineGroups></ext></extLst>`;
  return xml;
}

// ⭐ v3.106: Excel Table (ListObject) → xl/tables/tableN.xml
function buildTableXml(t, id) {
  let xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="${id}" name="${xmlEscape(t.name)}" displayName="${xmlEscape(t.name)}" ref="${t.ref}" headerRowCount="${t.headerRowCount ? 1 : 0}"${t.totalsRowCount ? ` totalsRowCount="1"` : ""}>`;
  if (t.showFilterButton !== false && t.headerRowCount) {
    const afr = tableAutoFilterRange(t);
    xml += `<autoFilter ref="${makeAddr(afr.r1, afr.c1)}:${makeAddr(afr.r2, afr.c2)}"/>`;
  }
  xml += `<tableColumns count="${t.columns.length}">`;
  t.columns.forEach((c, i) => {
    xml += `<tableColumn id="${i + 1}" name="${xmlEscape(String(c.name))}"`;
    if (t.totalsRowCount && c.fn && c.fn !== "custom") xml += ` totalsRowFunction="${xmlEscape(String(c.fn))}"`;
    xml += `/>`;
  });
  xml += `</tableColumns>`;
  xml += `<tableStyleInfo name="${xmlEscape(t.style || "TableStyleMedium2")}" showFirstColumn="${t.showFirstColumn ? 1 : 0}" showLastColumn="${t.showLastColumn ? 1 : 0}" showRowStripes="${t.showRowStripes !== false ? 1 : 0}" showColumnStripes="${t.showColumnStripes ? 1 : 0}"/>`;
  xml += `</table>`;
  return xml;
}

export async function writeXLSX(workbook, opts = {}) {
  const onProgress = typeof opts.onProgress === "function" ? opts.onProgress : null;

  const dataSheets = (workbook.sheets || []).filter(s => !s.isDoc);
  if (!dataSheets.length) {
    dataSheets.push({
      name: "Sheet1", rows: 20, cols: 5, hasHeader: false,
      cells: {}, formats: {}, borders: {}
    });
  }

  const stringMap = new Map();
  const stringList = [];
  const getStrIdx = (s) => {
    if (stringMap.has(s)) return stringMap.get(s);
    const idx = stringList.length;
    stringMap.set(s, idx);
    stringList.push(s);
    return idx;
  };

  const { dxfs, perSheet: cfPerSheet } = collectConditionalFormats(dataSheets);
  const fullStyles = collectFullStyles(dataSheets);
  const { cellToXfIdx } = fullStyles;
  const needsStyles = fullStyles.cellXfs.length > 1 || dxfs.length > 0;

  const sheetXmls = [];
  const sheetRelsXmls = [];
  const tableFiles = [];
  let tableGlobalId = 0;
  const totalSheets = dataSheets.length;
  let sheetIdx = 0;

  for (const sheet of dataSheets) {
    sheetIdx++;
    _emitProgress(onProgress, "sheet", sheetIdx, totalSheets);

    const cells = sheet.cells || {};
    const sheetBorders = sheet.borders || {};
    const sheetFormats = sheet.formats || {};
    const allAddrs = new Set([
      ...Object.keys(cells),
      ...Object.keys(sheetBorders),
      ...Object.keys(sheetFormats)
    ]);

    const rowMap = new Map();
    for (const addr of allAddrs) {
      const m = /^([A-Z]+)(\d+)$/.exec(addr);
      if (!m) continue;
      const r = parseInt(m[2], 10);
      const c = colToNum(m[1]);
      const val = cells[addr];
      const styleIdx = cellToXfIdx.get(sheet.name + "!" + addr);
      const hasValue = !(val === "" || val == null);
      const hasStyle = styleIdx != null;
      if (!hasValue && !hasStyle) continue;
      if (!rowMap.has(r)) rowMap.set(r, []);
      rowMap.get(r).push({ c, addr, val, styleIdx });
    }

    const rowNums = [...rowMap.keys()].sort((a, b) => a - b);
    for (const r of rowNums) rowMap.get(r).sort((a, b) => a.c - b.c);

    let sheetDataXml = "<sheetData>";
    for (const r of rowNums) {
      sheetDataXml += `<row r="${r}">`;
      for (const { addr, val, styleIdx } of rowMap.get(r)) {
        const sAttr = styleIdx != null ? ` s="${styleIdx}"` : "";
        const hasValue = !(val === "" || val == null);

        if (!hasValue) {
          sheetDataXml += `<c r="${addr}"${sAttr}/>`;
          continue;
        }
        if (typeof val === "boolean") {
          sheetDataXml += `<c r="${addr}"${sAttr} t="b"><v>${val ? 1 : 0}</v></c>`;
        } else if (typeof val === "number" && Number.isFinite(val)) {
          sheetDataXml += `<c r="${addr}"${sAttr}><v>${val}</v></c>`;
        } else if (typeof val === "string" && val.startsWith("=")) {
          sheetDataXml += `<c r="${addr}"${sAttr}><f>${xmlEscape(val.slice(1))}</f></c>`;
        } else {
          const idx = getStrIdx(String(val));
          sheetDataXml += `<c r="${addr}"${sAttr} t="s"><v>${idx}</v></c>`;
        }
      }
      sheetDataXml += `</row>`;
    }
    sheetDataXml += "</sheetData>";

    const mergeXml = buildMergeCellsXml(sheet);
    const cfXml = buildConditionalFormattingXml(cfPerSheet.get(sheet.name) || []);
    const dvXml = buildDataValidationsXml(sheet);
    // ⭐ v3.106: tableParts + worksheet rels cho Excel Tables
    const sheetTables = Array.isArray(sheet.tables) ? sheet.tables : [];
    let tpXml = "";
    let wsRelsXml = null;
    if (sheetTables.length) {
      tpXml = `<tableParts count="${sheetTables.length}">`;
      wsRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`;
      sheetTables.forEach((t, ti) => {
        tableGlobalId++;
        const rid = `rId${ti + 1}`;
        tpXml += `<tablePart r:id="${rid}"/>`;
        wsRelsXml += `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table${tableGlobalId}.xml"/>`;
        tableFiles.push({ path: `xl/tables/table${tableGlobalId}.xml`, xml: buildTableXml(t, tableGlobalId) });
      });
      tpXml += `</tableParts>`;
      wsRelsXml += `</Relationships>`;
    }
    sheetRelsXmls.push(wsRelsXml);

    // ⭐ v3.107: sparklines extLst (phần tử CUỐI của worksheet theo schema)
    const spkXml = buildSparklinesExtXml(sheet);
    const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      sheetDataXml + mergeXml + cfXml + dvXml + tpXml + spkXml +
      `</worksheet>`;
    sheetXmls.push(xml);
  }

  let ssXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
  ssXml += `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${stringList.length}" uniqueCount="${stringList.length}">`;
  for (const s of stringList) ssXml += `<si><t xml:space="preserve">${xmlEscape(s)}</t></si>`;
  ssXml += `</sst>`;

  let wbXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
  wbXml += `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">`;
  wbXml += `<bookViews><workbookView activeTab="0"/></bookViews>`;
  wbXml += `<sheets>`;
  for (let i = 0; i < dataSheets.length; i++) {
    wbXml += `<sheet name="${xmlEscape(dataSheets[i].name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`;
  }
  wbXml += `</sheets></workbook>`;

  let relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
  relsXml += `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`;
  for (let i = 0; i < dataSheets.length; i++) {
    relsXml += `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`;
  }
  relsXml += `<Relationship Id="rId${dataSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>`;
  if (needsStyles) {
    relsXml += `<Relationship Id="rId${dataSheets.length + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`;
  }
  relsXml += `</Relationships>`;

  let ctXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
  ctXml += `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`;
  ctXml += `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`;
  ctXml += `<Default Extension="xml" ContentType="application/xml"/>`;
  ctXml += `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>`;
  for (let i = 0; i < dataSheets.length; i++) {
    ctXml += `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`;
  }
  ctXml += `<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>`;
  if (needsStyles) {
    ctXml += `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>`;
  }
  for (const tf of tableFiles) {
    ctXml += `<Override PartName="/${tf.path}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>`;
  }
  ctXml += `</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const files = new Map();
  files.set("[Content_Types].xml", utf8Encode(ctXml));
  files.set("_rels/.rels", utf8Encode(rootRelsXml));
  files.set("xl/workbook.xml", utf8Encode(wbXml));
  files.set("xl/_rels/workbook.xml.rels", utf8Encode(relsXml));
  files.set("xl/sharedStrings.xml", utf8Encode(ssXml));
  for (let i = 0; i < sheetXmls.length; i++) {
    files.set(`xl/worksheets/sheet${i + 1}.xml`, utf8Encode(sheetXmls[i]));
  }
  for (let i = 0; i < sheetRelsXmls.length; i++) {
    if (sheetRelsXmls[i]) files.set(`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, utf8Encode(sheetRelsXmls[i]));
  }
  for (const tf of tableFiles) files.set(tf.path, utf8Encode(tf.xml));
  if (needsStyles) {
    const stylesXml = buildStylesXml(fullStyles, dxfs);
    if (stylesXml) files.set("xl/styles.xml", utf8Encode(stylesXml));
  }

  return zip(files, { onProgress });
}

// ═══════════════════════════════════════════════════════════
// 21. Public utility
// ═══════════════════════════════════════════════════════════
export function isXlsxAvailable() {
  return HAS_STREAMS
    && typeof DOMParser !== "undefined"
    && typeof TextEncoder !== "undefined";
}