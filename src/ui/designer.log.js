// ============================================================
// PenAutoWeb — Designer Log Subsystem
// ⭐ v3.18.0 — Log buffer + format + RAF-batched render + export
//
// Vai trò:
//   · Buffer in-memory ring 2000 dòng.
//   · stepKeyIndex LRU 5000 — chống leak flow dài.
//   · RAF-batched DOM insert (16ms) — gom N log/1 frame.
//   · Format step start/end theo 27 master actions.
//
// Contract bất dịch:
//   · Export fmtStepStart/fmtStepEnd cho designer.js dùng trong MSG.EVT handler.
//   · Export log()/findLogEntry()/updateLogRowDOM() cho event pipeline.
//   · Shape entry giữ nguyên — không phá stepKeyIndex lookup.
// ============================================================

import { LIMITS } from "../shared/constants.js";
import { state } from "./designer.state.js";
import { esc, $, BoundedMap, downloadBlob } from "./designer.core.js";
import { emojisToSvg, UI_ICONS } from "./designer.icons.js";
import { countSheets } from "./workbookHelpers.js";

// ═══════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════
const STEP_KEY_INDEX_MAX = LIMITS.LOG_LRU_INDEX || 5000;
const LOG_RENDER_BATCH_MS = LIMITS.LOG_BATCH_INTERVAL || 16;

let MAX_LOG_LINES = 2000;

// ═══════════════════════════════════════════════════════════
// BUFFER STATE
// ═══════════════════════════════════════════════════════════
const logBuf = [];
const stepKeyIndex = new BoundedMap(STEP_KEY_INDEX_MAX);

// RAF-batched DOM insert
let _logRAF = null;
const _logPendingEntries = [];
const _logPendingUpdate = [];

// ═══════════════════════════════════════════════════════════
// SETTERS / GETTERS
// ═══════════════════════════════════════════════════════════
export function getMaxLogLines() { return MAX_LOG_LINES; }

export function setMaxLogLines(n) {
  const v = Math.max(100, Math.min(10000, Number(n) || 2000));
  MAX_LOG_LINES = v;
  if (logBuf.length > MAX_LOG_LINES) {
    logBuf.splice(0, logBuf.length - MAX_LOG_LINES);
  }
  return v;
}

// ⭐ v3.20.1 (P4a): format tách sang designer.log.format.js (re-export giữ contract).
import { fmtStepStart, fmtStepEnd } from "./designer.log.format.js";
export { fmtStepStart, fmtStepEnd };

// ═══════════════════════════════════════════════════════════
// LOG() — entry point
// ═══════════════════════════════════════════════════════════
export function log(level, msg, meta = {}) {
  const entry = {
    key: meta.key || ("e:" + Date.now() + ":" + Math.random().toString(36).slice(2, 6)),
    ts: Date.now(),
    level,
    msg: String(msg ?? ""),
    msgHtml: meta.msgHtml || null,
    type: meta.type || "msg",
    stepType: meta.stepType || "",
    index: meta.index,
    flowId: meta.flowId || "",
    duration: meta.duration != null ? meta.duration : null,
    icon: meta.icon || null,
    state: meta.state || "done",
    stepStartTime: meta.stepStartTime || null
  };

  logBuf.push(entry);
  if (logBuf.length > MAX_LOG_LINES) {
    logBuf.splice(0, logBuf.length - MAX_LOG_LINES);
  }
  if (meta.key) stepKeyIndex.set(meta.key, entry);

  _logPendingEntries.push(entry);
  _scheduleLogFlush();
  updateLogCount();
  return entry;
}

export function findLogEntry(key) {
  const cached = stepKeyIndex.get(key);
  if (cached && logBuf.includes(cached)) return cached;
  return logBuf.find(e => e.key === key);
}

// ═══════════════════════════════════════════════════════════
// RAF-BATCHED DOM FLUSH
// ═══════════════════════════════════════════════════════════
function _scheduleLogFlush() {
  if (_logRAF != null) return;
  _logRAF = requestAnimationFrame(() => {
    _logRAF = null;
    _flushLogBatch();
  });
}

function _flushLogBatch() {
  const el = $("logBody");
  if (!el) return;

  const empty = el.querySelector(".log-empty");
  if (empty && (_logPendingEntries.length || _logPendingUpdate.length)) empty.remove();

  if (_logPendingEntries.length) {
    let html = "";
    for (const e of _logPendingEntries) {
      if (!matchesLogFilter(e)) continue;
      html += renderLogRow(e);
    }
    if (html) {
      el.insertAdjacentHTML("beforeend", html);
      const rows = el.querySelectorAll(".log-row");
      const overflow = rows.length - MAX_LOG_LINES;
      if (overflow > 0) {
        for (let i = 0; i < overflow; i++) rows[i].remove();
      }
    }
    _logPendingEntries.length = 0;
  }

  if (_logPendingUpdate.length) {
    for (const e of _logPendingUpdate) {
      const safe = String(e.key).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
      const row = el.querySelector(`.log-row[data-step-key="${safe}"]`);
      if (row) {
        if (!matchesLogFilter(e)) { row.remove(); continue; }
        row.outerHTML = renderLogRow(e);
      } else if (matchesLogFilter(e)) {
        el.insertAdjacentHTML("beforeend", renderLogRow(e));
      }
    }
    _logPendingUpdate.length = 0;
  }

  if (state.logAutoScroll) el.scrollTop = el.scrollHeight;
}

// ═══════════════════════════════════════════════════════════
// FILTER
// ═══════════════════════════════════════════════════════════
function matchesLogFilter(e) {
  if (state.logLevelFilter !== "all" && e.level !== state.logLevelFilter) return false;
  if (state.logTypeFilter !== "all" && e.type !== state.logTypeFilter) return false;
  if (state.logSearch && !e.msg.toLowerCase().includes(state.logSearch)) return false;
  return true;
}

// ═══════════════════════════════════════════════════════════
// RENDER ROW
// ═══════════════════════════════════════════════════════════
function renderLogRow(e) {
  const ts = new Date(e.ts).toTimeString().slice(0, 8);
  const cls = ["log-row", "lv-" + e.level];
  if (e.type === "flow") cls.push("k-flow");
  else if (e.type === "scenario") cls.push("k-scenario");
  else if (e.type === "step") {
    if (e.state === "running") cls.push("k-step-pending");
    else if (e.state === "error") cls.push("k-step-error");
    else cls.push("k-step-end");
  }
  const icon = emojisToSvg(e.icon) || ({
    info: UI_ICONS.dot, warn: UI_ICONS.warn, error: UI_ICONS.close, debug: UI_ICONS.dot, trace: UI_ICONS.dot
  }[e.level] || UI_ICONS.dot);

  let durClass = "log-dur";
  if (e.duration != null) {
    if (e.duration > 10000) durClass += " very-slow";
    else if (e.duration > 3000) durClass += " slow";
  }
  const durText = e.duration != null
    ? (e.duration < 1000 ? e.duration + "ms" : (e.duration / 1000).toFixed(1) + "s")
    : "";
  const typeLabel = e.stepType
    ? e.stepType
    : (e.type === "flow" ? "flow" : e.type === "scenario" ? "scenario" : "");
  const msgContent = emojisToSvg(e.msgHtml != null ? e.msgHtml : esc(e.msg));
  const titleAttr = `[${ts}] ${e.level.toUpperCase()} ${e.type}${e.stepType ? " " + e.stepType : ""} — ${e.msg}`;
  const keyAttr = e.key ? ` data-step-key="${esc(e.key)}"` : "";

  return `<div class="${cls.join(" ")}"${keyAttr} title="${esc(titleAttr)}">
    <span class="log-time">${ts}</span>
    <span class="log-icon">${icon}</span>
    <span class="log-type">${esc(typeLabel)}</span>
    <span class="log-msg">${msgContent}</span>
    <span class="${durClass}">${durText}</span>
  </div>`;
}

// ═══════════════════════════════════════════════════════════
// UPDATE ROW (queue vào batch)
// ═══════════════════════════════════════════════════════════
export function updateLogRowDOM(e) {
  _logPendingUpdate.push(e);
  _scheduleLogFlush();
}

// ═══════════════════════════════════════════════════════════
// FULL RE-RENDER (dùng khi đổi filter / init)
// ═══════════════════════════════════════════════════════════
export function renderLog() {
  const el = $("logBody");
  if (!el) return;
  const filtered = logBuf.filter(matchesLogFilter);
  if (!filtered.length) {
    el.innerHTML = `<div class="log-empty">${
      logBuf.length ? "Không có dòng nào khớp bộ lọc"
      : "Chưa có nhật ký. Bấm ▶ Bắt đầu để chạy."
    }</div>`;
    if (state.logAutoScroll) el.scrollTop = 0;
    return;
  }
  el.innerHTML = filtered.map(renderLogRow).join("");
  if (state.logAutoScroll) el.scrollTop = el.scrollHeight;
}

// ═══════════════════════════════════════════════════════════
// COUNT
// ═══════════════════════════════════════════════════════════
export function updateLogCount() {
  const el = $("logCount");
  if (!el) return;
  el.textContent = logBuf.length + "/" + MAX_LOG_LINES;
  el.classList.toggle("over", logBuf.length >= MAX_LOG_LINES * 0.9);
}

// ═══════════════════════════════════════════════════════════
// CLEAR (pure — không gọi setMasterStatus)
// ═══════════════════════════════════════════════════════════
export function clearLog() {
  logBuf.length = 0;
  stepKeyIndex.clear();
  _logPendingEntries.length = 0;
  _logPendingUpdate.length = 0;
  if (_logRAF != null) { cancelAnimationFrame(_logRAF); _logRAF = null; }

  const el = $("logBody");
  if (el) {
    el.innerHTML = `<div class="log-empty">Chưa có nhật ký. Bấm ▶ Bắt đầu để chạy.</div>`;
  }
  updateLogCount();
}

// ═══════════════════════════════════════════════════════════
// EXPORT
// ═══════════════════════════════════════════════════════════
export function exportLog() {
  if (!logBuf.length) return false;

  const lines = logBuf.map(e => {
    const ts = new Date(e.ts).toISOString();
    const dur = e.duration != null ? ` (${e.duration}ms)` : "";
    const st = e.state === "running" ? "[…] " : e.state === "error" ? "[X] " : "[OK] ";
    const tag = e.stepType ? `[${e.stepType}] ` : "";
    const textMsg = e.msgHtml
      ? String(e.msgHtml).replace(/<[^>]+>/g, "")
      : e.msg;
    return `${ts} [${e.level.toUpperCase()}] ${st}${tag}${textMsg}${dur}`;
  });

  const header = `# PenAutoWeb log — exported ${new Date().toISOString()}\n# Tổng ${logBuf.length} dòng\n`;
  downloadBlob(
    header + lines.join("\n"),
    "penautoweb-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + ".log",
    "text/plain;charset=utf-8"
  );
  return true;
}

// ═══════════════════════════════════════════════════════════
// BIND TOOLBAR — gọi 1 lần khi init
// opts.onClear: callback khi user click nút clear
// ═══════════════════════════════════════════════════════════
export function bindLogToolbar(opts = {}) {
  const search = $("logSearch");
  const levelFilter = $("logLevelFilter");
  const typeFilter = $("logTypeFilter");
  const autoScroll = $("logAutoScroll");
  const exportBtn = $("logExport");
  const clearBtn = $("btnClearLog");

  if (search) {
    search.addEventListener("input", () => {
      state.logSearch = search.value.trim().toLowerCase();
      renderLog();
    });
  }
  if (levelFilter) {
    levelFilter.addEventListener("change", () => {
      state.logLevelFilter = levelFilter.value;
      renderLog();
    });
  }
  if (typeFilter) {
    typeFilter.addEventListener("change", () => {
      state.logTypeFilter = typeFilter.value;
      renderLog();
    });
  }
  if (autoScroll) {
    autoScroll.addEventListener("click", () => {
      state.logAutoScroll = !state.logAutoScroll;
      autoScroll.classList.toggle("active", state.logAutoScroll);
      if (state.logAutoScroll) {
        const body = $("logBody");
        if (body) body.scrollTop = body.scrollHeight;
      }
    });
  }
  if (exportBtn) {
    exportBtn.addEventListener("click", () => {
      const ok = exportLog();
      if (typeof opts.onExport === "function") opts.onExport(ok);
    });
  }
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      clearLog();
      if (typeof opts.onClear === "function") opts.onClear();
    });
  }
}

// ═══════════════════════════════════════════════════════════
// HELPERS CHO DESIGNER.JS (event pipeline)
// ═══════════════════════════════════════════════════════════

/**
 * Thêm log cũ (từ background) vào buffer mà không phát DOM event.
 * Dùng trong init: nạp log tồn đọng từ MSG.GET_LOG.
 */
export function seedOldLogs(items) {
  if (!Array.isArray(items)) return;
  const slice = items.slice(-MAX_LOG_LINES);
  for (const e of slice) {
    logBuf.push({
      key: "old:" + Date.now() + ":" + Math.random().toString(36).slice(2, 6),
      ts: new Date(e.ts).getTime(),
      level: e.level,
      msg: e.msg,
      msgHtml: null,
      type: "msg",
      stepType: "",
      index: undefined,
      flowId: "",
      duration: null,
      icon: null,
      state: "done",
      stepStartTime: null
    });
  }
  if (logBuf.length > MAX_LOG_LINES) {
    logBuf.splice(0, logBuf.length - MAX_LOG_LINES);
  }
}

/** Lấy tổng số log hiện có — dùng cho badge. */
export function getLogCount() {
  return logBuf.length;
}
