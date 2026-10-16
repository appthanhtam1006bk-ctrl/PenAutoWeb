// ============================================================
// PenAutoWeb — Exception errors
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Thêm E_QUOTA, E_RESOURCE, E_RACE (resource/conflict guards)
//   · Thêm classify() — phân loại error thành nhóm xử lý
//   · Thêm isRetryable(), isSignalError(), isFatal()
//   · Thêm wrap() — bọc unknown error thành RpaError
//   · Thêm meta.retryable, meta.fatal cho guard logic
//   · 100% backward-compat với code cũ (RpaError signature giữ nguyên)
// ============================================================

import { TOOL_NAME } from "../../shared/constants.js";

export const TOOL = TOOL_NAME;

// ============================================================
// ERROR CODES
// ============================================================
export const ErrCode = Object.freeze({
  // ─── Core (giữ nguyên) ───
  TIMEOUT:  "E_TIMEOUT",
  SELECTOR: "E_SELECTOR",
  NAV:      "E_NAV",
  DATA:     "E_DATA",
  NET:      "E_NET",
  USER:     "E_USER",
  INTERNAL: "E_INTERNAL",
  ABORTED:  "E_ABORTED",

  // ─── v3.18.0 — resource + conflict ───
  QUOTA:    "E_QUOTA",     // storage quota exceeded
  RESOURCE: "E_RESOURCE",  // memory cap / xlsx cap / resource budget
  RACE:     "E_RACE"       // parallel conflict / lock contention / MV3 SW restart
});

// ============================================================
// RETRYABILITY MAP — v3.18.0
// Xác định error nào có thể retry được (dùng trong withRetry tự động)
// ============================================================
/** @type {Set<string>} */
const RETRYABLE_CODES = new Set([
  ErrCode.TIMEOUT,
  ErrCode.SELECTOR,
  ErrCode.NET,
  ErrCode.NAV,
  ErrCode.QUOTA,     // retry sau delay (gc / flush) có thể pass
  ErrCode.RACE       // retry sau delay cho SW/lock ổn định
]);

/** @type {Set<string>} */
const FATAL_CODES = new Set([
  ErrCode.USER,      // user config sai → không retry
  ErrCode.DATA,      // data corrupt → không retry
  ErrCode.ABORTED,   // user abort → không retry
  ErrCode.RESOURCE   // cap hit → retry không giúp được
]);

// ============================================================
// RPA ERROR
// ============================================================
export class RpaError extends Error {
  /**
   * @param {string} code — ErrCode.*
   * @param {string} message
   * @param {Object<string, any>} [meta] - metadata tự do
   *   · retryable?: boolean — override auto-detect
   *   · fatal?: boolean — override auto-detect
   *   · cause?: Error — error gốc (nếu wrap)
   *   · blockId?: string
   *   · stepIndex?: number
   */
  constructor(code, message, meta = {}) {
    super(`[${TOOL}] ${message}`);
    this.name = "PenAutoWebError";
    this.code = code;
    this.meta = /** @type {Object<string, any>} */ ({ tool: TOOL, ...meta });

    // Auto-detect retryable/fatal nếu không explicit
    if (this.meta.retryable === undefined) {
      this.meta.retryable = RETRYABLE_CODES.has(code);
    }
    if (this.meta.fatal === undefined) {
      this.meta.fatal = FATAL_CODES.has(code);
    }

    // Gắn cause nếu được truyền
    if (meta.cause instanceof Error) {
      this.cause = meta.cause;
    }

    // Preserve stack qua V8
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, RpaError);
    }
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      meta: this.meta,
      stack: this.stack
    };
  }
}

// ============================================================
// SIGNALS (control-flow, không phải error thực)
// ============================================================
export class BreakSignal extends Error {
  constructor() {
    super("__break__");
    this.signal = true;
    this.name = "BreakSignal";
    this.__stepIndex = null;
    this.__stepType = null;
  }
}

export class ContinueSignal extends Error {
  constructor() {
    super("__continue__");
    this.signal = true;
    this.name = "ContinueSignal";
    this.__stepIndex = null;
    this.__stepType = null;
  }
}

export class ReturnSignal extends Error {
  constructor(v) {
    super("__return__");
    this.signal = true;
    this.name = "ReturnSignal";
    this.value = v;
    this.__stepIndex = null;
    this.__stepType = null;
  }
}

// ============================================================
// GUARDS
// ============================================================

/**
 * Là signal (control-flow) chứ không phải error.
 * VM dùng để phân biệt.
 */
export function isSignal(e) {
  return !!(e && e.signal === true);
}

/**
 * Là RpaError (đã chuẩn hoá).
 */
export function isRpaError(e) {
  return e instanceof RpaError;
}

/**
 * Check error có retryable (auto theo code hoặc explicit qua meta).
 * Trả false nếu là signal hoặc fatal.
 */
export function isRetryable(e) {
  if (!e) return false;
  if (isSignal(e)) return false;
  if (e instanceof RpaError) {
    if (e.meta && e.meta.fatal === true) return false;
    if (e.meta && e.meta.retryable === true) return true;
    return RETRYABLE_CODES.has(e.code);
  }
  // Unknown error → retryable theo mặc định an toàn
  return true;
}

/**
 * Check error là fatal (không nên retry, không nên continue-on-error).
 */
export function isFatal(e) {
  if (!e) return false;
  if (isSignal(e)) return false;
  if (e instanceof RpaError) {
    if (e.meta && e.meta.fatal === true) return true;
    return FATAL_CODES.has(e.code);
  }
  return false;
}

/**
 * Là AbortError (user abort / signal.aborted).
 */
export function isAbortError(e) {
  if (!e) return false;
  if (e instanceof RpaError && e.code === ErrCode.ABORTED) return true;
  if (e.name === "AbortError") return true;
  if (e.message && /aborted/i.test(e.message)) return true;
  return false;
}

// ============================================================
// CLASSIFY — Phân loại error để log / UI hiển thị khác nhau
// ============================================================
export function classify(e) {
  if (!e) return { kind: "unknown", severity: "warn" };
  if (isSignal(e)) return { kind: "signal", severity: "debug" };
  if (isAbortError(e)) return { kind: "aborted", severity: "info" };

  if (e instanceof RpaError) {
    switch (e.code) {
      case ErrCode.USER:
      case ErrCode.DATA:
        return { kind: "user", severity: "warn" };
      case ErrCode.TIMEOUT:
      case ErrCode.SELECTOR:
      case ErrCode.NAV:
      case ErrCode.NET:
        return { kind: "runtime", severity: "error" };
      case ErrCode.QUOTA:
      case ErrCode.RESOURCE:
        return { kind: "resource", severity: "error" };
      case ErrCode.RACE:
        return { kind: "conflict", severity: "warn" };
      case ErrCode.INTERNAL:
        return { kind: "internal", severity: "error" };
      default:
        return { kind: "rpa", severity: "error" };
    }
  }

  return { kind: "unknown", severity: "error" };
}

// ============================================================
// WRAP — Bọc unknown error thành RpaError (giữ cause)
// ============================================================
export function wrap(e, fallbackCode = ErrCode.INTERNAL, fallbackMsg = null) {
  if (e instanceof RpaError) return e;
  if (isSignal(e)) return e; // signal pass-through

  if (e instanceof Error) {
    const msg = fallbackMsg || e.message || String(e);
    const w = new RpaError(fallbackCode, msg, { cause: e });
    return w;
  }

  return new RpaError(
    fallbackCode,
    fallbackMsg || String(e ?? "unknown error"),
    { cause: e }
  );
}

// ============================================================
// FACTORY HELPERS — viết ngắn cho các code phổ biến
// ============================================================
export const Errors = Object.freeze({
  timeout:  (msg, meta) => new RpaError(ErrCode.TIMEOUT,  msg, meta),
  selector: (msg, meta) => new RpaError(ErrCode.SELECTOR, msg, meta),
  nav:      (msg, meta) => new RpaError(ErrCode.NAV,      msg, meta),
  data:     (msg, meta) => new RpaError(ErrCode.DATA,     msg, meta),
  net:      (msg, meta) => new RpaError(ErrCode.NET,      msg, meta),
  user:     (msg, meta) => new RpaError(ErrCode.USER,     msg, meta),
  internal: (msg, meta) => new RpaError(ErrCode.INTERNAL, msg, meta),
  aborted:  (msg, meta) => new RpaError(ErrCode.ABORTED,  msg || "Aborted", meta),
  quota:    (msg, meta) => new RpaError(ErrCode.QUOTA,    msg, meta),
  resource: (msg, meta) => new RpaError(ErrCode.RESOURCE, msg, meta),
  race:     (msg, meta) => new RpaError(ErrCode.RACE,     msg, meta)
});