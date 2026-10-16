// ============================================================
// PenAutoWeb — Logger
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Batch sink: gom emit, flush theo frame (16ms) → giảm GC + IPC
//   · Streaming hook: attachStream(fn) / detachStream() cho
//     MessageChannel (designer tab nhận log qua stream thay vì pull)
//   · Ring buffer dùng LIMITS.LOG_BUF_SIZE (2000)
//   · Giữ 100% API cũ: trace/debug/info/warn/error + setLevel +
//     addSink + dump + clear + logStructured + logTable
// ============================================================

import { LOG_PREFIX, LIMITS } from "./constants.js";

const LEVELS = Object.freeze({ trace: 0, debug: 1, info: 2, warn: 3, error: 4 });

// Cap độ rộng cột bảng
const MAX_COL_WIDTH  = 40;
const MAX_TABLE_ROWS = 100;

// ============================================================
// PURE HELPERS
// ============================================================
function prettyJSON(data) {
  if (data === undefined) return "undefined";
  if (data === null) return "null";
  try {
    const out = JSON.stringify(data, null, 2);
    return out === undefined ? String(data) : out;
  } catch {
    try { return String(data); }
    catch { return "[unserializable]"; }
  }
}

function stringifyCell(v) {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") {
    let s;
    try { s = JSON.stringify(v); }
    catch { s = String(v); }
    return s.replace(/\n/g, "\\n").replace(/\r/g, "");
  }
  if (typeof v === "string") return v.replace(/\n/g, "\\n").replace(/\r/g, "");
  return String(v);
}

function normalizeRow(r) {
  if (r === null || r === undefined) return { value: "" };
  if (typeof r !== "object") return { value: r };
  if (Array.isArray(r)) {
    const obj = {};
    r.forEach((v, i) => { obj["col" + i] = v; });
    return obj;
  }
  return r;
}

function padRight(s, w) {
  const str = String(s ?? "");
  if (str.length === w) return str;
  if (str.length < w) return str + " ".repeat(w - str.length);
  if (w <= 1) return "…";
  return str.slice(0, w - 1) + "…";
}

function formatTable(rows) {
  if (!Array.isArray(rows)) return "(data không phải array)";
  if (rows.length === 0) return "(bảng rỗng)";

  const truncated = rows.length > MAX_TABLE_ROWS;
  const displayRows = truncated ? rows.slice(0, MAX_TABLE_ROWS) : rows;
  const normalized = displayRows.map(normalizeRow);

  const keys = [];
  const keySet = new Set();
  for (const row of normalized) {
    for (const k of Object.keys(row)) {
      if (!keySet.has(k)) { keySet.add(k); keys.push(k); }
    }
  }
  if (keys.length === 0) return "(không có cột)";

  const naturalWidths = keys.map(k => String(k).length);
  const cells = normalized.map(row =>
    keys.map((k, i) => {
      const s = stringifyCell(row[k]);
      if (s.length > naturalWidths[i]) naturalWidths[i] = s.length;
      return s;
    })
  );

  const widths = naturalWidths.map(w => Math.min(w, MAX_COL_WIDTH));

  const headerLine = keys.map((k, i) => padRight(String(k), widths[i])).join(" | ");
  const sepLine    = widths.map(w => "-".repeat(w)).join("-+-");
  const bodyLines  = cells.map(row =>
    row.map((s, i) => padRight(s, widths[i])).join(" | ")
  );

  const lines = [headerLine, sepLine, ...bodyLines];
  if (truncated) lines.push(`... (còn ${rows.length - MAX_TABLE_ROWS} dòng nữa)`);
  return lines.join("\n");
}

// ============================================================
// LOGGER CLASS
// ============================================================
export class Logger {
  /**
   * @param {string} [level="info"]
   * @param {Object<string, any>} [opts]
   *   · max?: number — buffer size (default LIMITS.LOG_BUF_SIZE)
   *   · batchInterval?: number — ms (default LIMITS.LOG_BATCH_INTERVAL)
   *   · consoleEcho?: boolean — in ra console (default true)
   */
  constructor(level = "info", opts = {}) {
    this.level = LEVELS[level] ?? 2;
    this.max = Math.max(50, Number(opts.max) || LIMITS.LOG_BUF_SIZE);
    this.buf = [];

    this.sinks = [];
    this._streamEmit = null;
    this._sinkBuffer = [];
    this._sinkTimer = null;

    this._batchInterval = Math.max(0, Number(opts.batchInterval) || LIMITS.LOG_BATCH_INTERVAL);
    this._consoleEcho = opts.consoleEcho !== false;
  }

  // ============================================================
  // CONFIG
  // ============================================================
  setLevel(level) { this.level = LEVELS[level] ?? 2; }

  addSink(fn) {
    if (typeof fn === "function" && !this.sinks.includes(fn)) {
      this.sinks.push(fn);
    }
  }

  removeSink(fn) {
    const i = this.sinks.indexOf(fn);
    if (i >= 0) this.sinks.splice(i, 1);
  }

  /** ⭐ v3.18.0 — attach stream emitter (MessageChannel port.postMessage) */
  attachStream(emitFn) {
    if (typeof emitFn === "function") this._streamEmit = emitFn;
  }

  detachStream() {
    this._streamEmit = null;
  }

  // ============================================================
  // CORE EMIT
  // ============================================================
  _emit(level, msg) {
    if (LEVELS[level] < this.level) return;

    const line = {
      ts: new Date().toISOString(),
      level,
      msg: (msg == null) ? "" : String(msg),
      tool: "PenAutoWeb"
    };

    // Ring buffer
    this.buf.push(line);
    if (this.buf.length > this.max) {
      this.buf.splice(0, this.buf.length - this.max);
    }

    // Batch sinks + stream
    this._sinkBuffer.push(line);
    this._scheduleSinkFlush();

    // Console (sync, chỉ dev)
    if (this._consoleEcho) {
      const prefix = `${LOG_PREFIX}[${level.toUpperCase()}]`;
      const out = console[level] || console.log;
      out(prefix, line.msg);
    }
  }

  _scheduleSinkFlush() {
    if (this._sinkTimer != null) return;
    this._sinkTimer = setTimeout(() => {
      this._sinkTimer = null;
      this._flushSinks();
    }, this._batchInterval);
  }

  _flushSinks() {
    if (this._sinkBuffer.length === 0) return;
    const batch = this._sinkBuffer;
    this._sinkBuffer = [];

    const hasSinks = this.sinks.length > 0;
    const hasStream = typeof this._streamEmit === "function";
    if (!hasSinks && !hasStream) return;

    for (const line of batch) {
      if (hasSinks) {
        for (const fn of this.sinks) {
          try { fn(line); } catch { /* swallow */ }
        }
      }
      if (hasStream) {
        try { this._streamEmit(line); } catch { /* swallow */ }
      }
    }
  }

  /** ⭐ v3.18.0 — flush pending sink buffer (dùng trước khi đóng SW) */
  flush() {
    if (this._sinkTimer != null) {
      clearTimeout(this._sinkTimer);
      this._sinkTimer = null;
    }
    this._flushSinks();
  }

  // ============================================================
  // CLASSIC METHODS (backward compat)
  // ============================================================
  trace(m) { this._emit("trace", m); }
  debug(m) { this._emit("debug", m); }
  info(m)  { this._emit("info", m); }
  warn(m)  { this._emit("warn", m); }
  error(m) { this._emit("error", m); }

  // ============================================================
  // STRUCTURED HELPERS
  // ============================================================
  logStructured(level, label, data) {
    const lvl = LEVELS[level] !== undefined ? level : "info";
    const jsonStr = prettyJSON(data);
    const message = label ? `[${label}]\n${jsonStr}` : jsonStr;
    this._emit(lvl, message);
  }

  logTable(level, label, rows) {
    const lvl = LEVELS[level] !== undefined ? level : "info";
    const tableStr = formatTable(rows);
    const message = label ? `[${label}]\n${tableStr}` : tableStr;
    this._emit(lvl, message);
  }

  // ============================================================
  // BUFFER
  // ============================================================
  dump() { return this.buf.slice(); }
  clear() { this.buf.length = 0; }

  get size() { return this.buf.length; }
}