// ============================================================
// PenAutoWeb — Shared constants
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Bump VERSION = "3.18.0" (single source of truth)
//   · Thêm MSG mới: KEEP_ALIVE, CHECKPOINT_FLUSH, LOG_STREAM,
//                   STORAGE_BATCH, STORAGE_FLUSH
//   · Thêm LIMITS — caps cho mọi buffer / queue / cache
//   · Thêm STORAGE_KEYS — central key naming (tránh hard-code)
//   · Thêm FLAGS — feature toggle cho backward-compat migration
//   · Giữ 100% tương thích scenario JSON + checkpoint format cũ
// ============================================================

export const VERSION       = "3.112.0";
export const TOOL_NAME     = "PenAutoWeb";
export const SCHEMA_ID     = "penautoweb/1.0";
export const SCHEMA_VERSION = "1.0";
export const STORAGE_PREFIX = "paw:";
export const LOG_PREFIX    = "[PAW]";

// ============================================================
// LIMITS — caps cho mọi buffer / queue / cache (v3.18.0)
// Tránh leak, tránh OOM, tránh treo UI trên flow dài.
// ============================================================
export const LIMITS = Object.freeze({
  // ─── Checkpoint ───
  CHECKPOINT_DEBOUNCE_MS: 2000,      // gom write trong 2s
  CHECKPOINT_BATCH_SIZE:  16,        // flush khi đủ 16 pending
  CHECKPOINT_LRU:         50,        // giữ tối đa 50 flowId checkpoint
  CHECKPOINT_INDEX_KEY:   "paw:checkpoint:index",

  // ─── Logger ───
  LOG_BUF_SIZE:           10000,      // ring buffer (giữ nguyên)
  LOG_LRU_INDEX:          5000,      // stepKeyIndex LRU
  LOG_BATCH_INTERVAL:     16,        // ms — gom DOM insert ≤ 1 frame
  LOG_STREAM_THRESHOLD:   200,       // dùng MessageChannel khi flow > N steps

  // ─── Expression evaluator ───
  EVAL_CACHE_SIZE:        2000,      // LRU AST cache
  EVAL_PATH_CACHE_SIZE:   1000,      // LRU path-split cache

  // ─── Formula engine ───
  FORMULA_AST_CACHE:      1500,      // shared parse cache

  // ─── DepGraph ───
  DEP_RANGE_THRESHOLD:    500,       // cells — expand nếu < N, range-level nếu ≥
  DEP_RANGE_EXPAND_LIMIT: 10000,     // hard cap expand (safety)

  // ─── XLSX ───
  XLSX_MEM_CAP_BYTES:     100 * 1024 * 1024,   // 100MB uncompressed cap
  XLSX_CHUNK_SIZE:        64 * 1024,           // 64KB streaming chunk

  // ─── Runtime / Scheduler ───
  KEEP_ALIVE_INTERVAL_MS: 20000,     // chrome.alarms period (min 30s strict → dùng 20s "when" alternative)
  FLOW_HISTORY_LRU:       50,        // giữ 50 flow gần nhất
  PERSIST_LOCK_LRU:       100,       // LRU lock map

  // ─── CDP ───
  CDP_RETRY_TIMES:        3,
  CDP_RETRY_DELAYS:       [200, 500, 1000],
  CDP_ATTACH_TIMEOUT_MS:  5000,
  CDP_EVAL_TIMEOUT_MS:    30000,

  // ─── UI Designer ───
  VIRTUAL_SCROLL_THRESHOLD: 200,     // kích hoạt virtual scroll khi steps > N
  VIRTUAL_SCROLL_BUFFER:    10,      // render thêm N rows trên/dưới viewport
  UNDO_DELTA_THRESHOLD:     50,      // dùng JSON Patch khi blocks > N
  UNDO_STACK_MAX:           100,

  // ─── VM ───
  STEP_SEQ_MAX:           Number.MAX_SAFE_INTEGER,
  MAX_NESTED_DEPTH:       50,        // guard deep scenario

  // ─── Script action (v3.112.0) ───
  SCRIPT_MAX_CODE_BYTES:  512 * 1024,  // cap tổng code HTML+CSS+JS mỗi step
  SCRIPT_MAX_APPS:        8,           // số app overlay keepAlive tối đa / tab
  SCRIPT_DEFAULT_TIMEOUT_MS: 30000,    // timeout mặc định khi await = true

  // ─── Content script ───
  CONTENT_MSG_TIMEOUT_MS: 60000,     // default send timeout
  CONTENT_PING_TIMEOUT_MS: 2000,
  CONTENT_INJECT_SETTLE_MS: 150,

  // ─── Net ───
  NET_DEFAULT_TIMEOUT_MS: 30000,
  NET_MAX_LISTENERS:      50,

  // ─── Storage ───
  STORAGE_BATCH_MS:       200,       // debounce batch non-critical writes (ChromeStorage.queueSet)
  STORAGE_WRITE_LRU:      100,

  // ─── Schedule (v3.100.0) ───
  SCHEDULE_MAX_ENTRIES:   20,        // tối đa 20 lịch đang kích hoạt
  SCHEDULE_MAX_PERIOD_MINUTES: 43200, // cap interval 30 ngày

  // ─── Recorder (v3.101.0) ───
  REC_MAX_EVENTS:         500        // tối đa 500 sự kiện / phiên ghi
});

// ============================================================
// MESSAGE TYPES
// ============================================================
export const MSG = {
  // ============================================================
  // CORE — bridge.js xử lý (CORE Set)
  // ============================================================
  // Scenario
  RUN_SCENARIO:    "paw.run",
  RUN_INLINE:      "paw.run.inline",
  ABORT_SCENARIO:  "paw.abort",
  CLEAR_QUEUE:     "paw.queue.clear",

  // Scenario CRUD
  LIST_SCENARIOS:  "paw.list",
  SAVE_SCENARIO:   "paw.save",
  DELETE_SCENARIO: "paw.delete",

  // Log
  GET_LOG:         "paw.log.get",
  CLEAR_LOG:       "paw.log.clear",

  // State
  GET_STATE:       "paw.state.get",

  // Checkpoint
  LIST_CHECKPOINTS:  "paw.checkpoint.list",
  GET_CHECKPOINT:    "paw.checkpoint.get",
  CLEAR_CHECKPOINT:  "paw.checkpoint.clear",
  // ⭐ v3.18.0 — checkpoint batch flush (SW internal + bridge)
  CHECKPOINT_FLUSH:  "paw.checkpoint.flush",

  // ============================================================
  // CONTENT SCRIPT — CS ↔ SW
  // ============================================================
  CS_ACTION:       "paw.cs.action",
  CS_PING:         "paw.cs.ping",
  CS_READY:        "paw.cs.ready",

  // ============================================================
  // MISC — broadcast + background handlers
  // ============================================================
  EVT:             "paw.evt",
  SCREENSHOT:      "paw.screenshot",
  WAIT_NET:        "paw.waitNet",

  // ⭐ v3.18.0 — MV3 SW keep-alive
  KEEP_ALIVE:      "paw.keepAlive",

  // ⭐ v3.18.0 — log stream (MessageChannel bootstrap)
  LOG_STREAM:      "paw.log.stream",

  // ⭐ v3.18.0 — storage batch queue (UI → SW)
  STORAGE_BATCH:   "paw.storage.batch",
  STORAGE_FLUSH:   "paw.storage.flush",

  // ============================================================
  // VAULT — full CRUD + passphrase + clear
  // ============================================================
  VAULT_UNLOCK:      "paw.vault.unlock",
  VAULT_LOCK:        "paw.vault.lock",
  VAULT_LIST:        "paw.vault.list",
  VAULT_PUT:         "paw.vault.put",
  VAULT_GET:         "paw.vault.get",
  VAULT_REMOVE:      "paw.vault.remove",
  VAULT_REHYDRATE:   "paw.vault.rehydrate",
  VAULT_CHANGE_PASS: "paw.vault.change-pass",
  VAULT_CLEAR:       "paw.vault.clear",

  // ============================================================
  // FILE
  // ============================================================
  FILE_LIST:        "paw.file.list",
  FILE_GET:         "paw.file.get",
  FILE_PUT:         "paw.file.put",
  FILE_REMOVE:      "paw.file.remove",
  FILE_UPLOAD:      "paw.file.upload",
  FILE_DOWNLOAD:    "paw.file.download",

  // ============================================================
  // SHEET
  // ============================================================
  SHEET_PUT_EDITING:   "paw.sheet.put-editing",
  SHEET_GET_EDITING:   "paw.sheet.get-editing",
  SHEET_CLEAR_EDITING: "paw.sheet.clear-editing",
  SHEET_UPDATE:        "paw.sheet.update",
  SHEET_GET_UPDATE:    "paw.sheet.get-update",
  SHEET_CLEAR_UPDATE:  "paw.sheet.clear-update",
  SHEET_UPDATED:       "paw.sheet.updated",

  // ============================================================
  // SCHEDULE — lập lịch chạy scenario (v3.100.0)
  // ============================================================
  SCHEDULE_LIST:       "paw.schedule.list",
  SCHEDULE_PUT:        "paw.schedule.put",
  SCHEDULE_REMOVE:     "paw.schedule.remove",
  SCHEDULE_RUN_NOW:    "paw.schedule.run-now",

  // ============================================================
  // RECORDER — ghi thao tác người dùng (v3.101.0)
  // ============================================================
  REC_START:           "paw.rec.start",
  REC_STOP:            "paw.rec.stop",
  REC_STATE:           "paw.rec.state",
  REC_CLEAR:           "paw.rec.clear",
  REC_EVENT:           "paw.rec.event"
};

// ============================================================
// STORAGE KEY HELPER
// ============================================================
export const k = (name) => STORAGE_PREFIX + name;

// ============================================================
// STORAGE KEYS — v3.18.0 central naming (tránh hard-code)
// ============================================================
export const STORAGE_KEYS = Object.freeze({
  SETTINGS:           "paw:settings",
  SCENARIO_PREFIX:    "paw:scenario:",
  CHECKPOINT_PREFIX:  "paw:checkpoint:",
  CHECKPOINT_INDEX:   "paw:checkpoint:index",
  VAULT_DATA:         "paw:vault.data",
  VAULT_PASS_SESSION: "paw:vault.pass",
  FILE_PREFIX:        "paw:file:",
  FILE_INDEX:         "paw:file:index",
  SHEET_EDITING:      "paw:sheet.editing",
  SHEET_UPDATE:       "paw:sheet.update",
  SCHEDULE_PREFIX:    "paw:schedule:",
  SCHEDULE_INDEX:     "paw:schedules",
  REC_SESSION:        "paw:rec.session",
  ACTIVE_TAB:         "paw:activeTab"
});

// ============================================================
// MSG GROUPS (giữ nguyên, thêm KEEP_ALIVE vào MISC)
// ============================================================
export const MSG_GROUPS = {
  CORE: [
    "RUN_SCENARIO", "RUN_INLINE", "ABORT_SCENARIO", "CLEAR_QUEUE",
    "LIST_SCENARIOS", "SAVE_SCENARIO", "DELETE_SCENARIO",
    "GET_LOG", "CLEAR_LOG", "GET_STATE",
    "LIST_CHECKPOINTS", "GET_CHECKPOINT", "CLEAR_CHECKPOINT",
    "CHECKPOINT_FLUSH"
  ],
  CS: ["CS_ACTION", "CS_PING", "CS_READY"],
  MISC: ["EVT", "SCREENSHOT", "WAIT_NET", "KEEP_ALIVE",
         "LOG_STREAM", "STORAGE_BATCH", "STORAGE_FLUSH"],
  VAULT: ["VAULT_UNLOCK", "VAULT_LOCK", "VAULT_LIST", "VAULT_PUT",
          "VAULT_GET", "VAULT_REMOVE", "VAULT_REHYDRATE",
          "VAULT_CHANGE_PASS", "VAULT_CLEAR"],
  FILE: ["FILE_LIST", "FILE_GET", "FILE_PUT", "FILE_REMOVE",
         "FILE_UPLOAD", "FILE_DOWNLOAD"],
  SHEET: ["SHEET_PUT_EDITING", "SHEET_GET_EDITING", "SHEET_CLEAR_EDITING",
          "SHEET_UPDATE", "SHEET_GET_UPDATE", "SHEET_CLEAR_UPDATE",
          "SHEET_UPDATED"],
  SCHEDULE: ["SCHEDULE_LIST", "SCHEDULE_PUT", "SCHEDULE_REMOVE",
             "SCHEDULE_RUN_NOW"],
  REC: ["REC_START", "REC_STOP", "REC_STATE", "REC_CLEAR", "REC_EVENT"]
};

// ============================================================
// FLAGS — Feature toggle + migration markers (v3.18.0)
// ============================================================
export const FLAGS = Object.freeze({
  // Storage format versions
  CHECKPOINT_FORMAT_V2: true,
  SCENARIO_FORMAT_V1:   true,

  // Runtime behavior
  CHECKPOINT_ENABLED:   true,
  KEEP_ALIVE_ENABLED:   true,
  LOG_STREAM_ENABLED:   true,
  VIRTUAL_SCROLL:       true,
  DELTA_UNDO:           true,

  // Safety guards
  QUOTA_GUARD:          true,
  MEM_GUARD:            true,
  RACE_GUARD:           true
});

// ============================================================
// CAPABILITY SENTINEL — dùng để chống double-inject
// (bootstrap.js + namespace.js cùng tham chiếu)
// ============================================================
export const CONTENT_SENTINEL_KEY = Symbol.for("paw_content_loaded");

// ============================================================
// ENV — Node vs Browser detection (dùng chung nhiều module)
// ============================================================
export const HAS_CHROME_API = (typeof chrome !== "undefined")
  && !!(chrome.runtime && chrome.runtime.id);

export const HAS_CRYPTO = (typeof crypto !== "undefined")
  && !!(crypto.subtle);

export const HAS_COMPRESSION = (typeof CompressionStream !== "undefined")
  && (typeof DecompressionStream !== "undefined");
