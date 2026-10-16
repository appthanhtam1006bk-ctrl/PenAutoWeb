// ============================================================
// PenAutoWeb — retry helper (withRetry: backoff + signal-aware)
// ============================================================
import { isSignal } from "./errors.js";

/**
 * @param {function} fn
 * @param {Object<string, any>} [opts]
 */
export async function withRetry(fn, { times = 0, delay = 500, backoff = 1.5, onRetry, signal } = {}) {
  let lastErr;
  for (let i = 0; i <= times; i++) {
    if (signal && signal.aborted) throw new Error("aborted");
    try { return await fn(i); }
    catch (e) {
      if (isSignal(e)) throw e;
      lastErr = e;
      if (i === times) break;
      const d = Math.round(delay * Math.pow(backoff, i));
      if (onRetry) onRetry(e, i, d);
      await new Promise(r => setTimeout(r, d));
    }
  }
  throw lastErr;
}