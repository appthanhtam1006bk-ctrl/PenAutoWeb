// ============================================================
// PenAutoWeb — ChromeStorage
// ⭐ v3.18.0 — MASTER UPGRADE
//   · setMany / getMany — batch operations (N IPC → 1 IPC)
//   · queueSet / flush — debounced write queue cho non-critical
//     data (gom writes trong STORAGE_BATCH_MS = 200ms)
//   · listAll — list keys + values trong 1 lần đọc
//   · Giữ 100% API: get/set/remove/list/tx
// ⭐ v3.18.0-quota-fix — REMOVE QUOTA GUARD
//   · Manifest đã khai báo "unlimitedStorage" → Chrome không giới
//     hạn storage. Việc tự chặn 5MB là mâu thuẫn + phá vỡ workbook
//     lớn (regression từ v3.17.0).
//   · Xóa hoàn toàn: _guardQuota, _estimatedBytes, _quotaWarned,
//     _resyncQuota, _estimateBytes, _ensureInit, LIMITS.STORAGE_QUOTA
//   · Storage vẫn handle E_QUOTA tự nhiên từ Chrome nếu gặp (trả
//     error gốc lên caller, không phân loại lại).
// ============================================================

import { IStorage } from "../interfaces/IStorage.js";
import { LIMITS } from "../../shared/constants.js";
import { RpaError, ErrCode } from "../../core/exception/errors.js";

// ============================================================
// CHROME STORAGE
// ============================================================
export class ChromeStorage extends IStorage {
  /**
   * @param {object} [opts]
   *   · logger?: Logger
   *   · batchMs?: number — debounce queue (default LIMITS.STORAGE_BATCH_MS)
   */
  constructor(opts = {}) {
    super();
    this.logger = opts.logger || null;
    this.batchMs = Number.isFinite(opts.batchMs) && opts.batchMs > 0
      ? opts.batchMs
      : LIMITS.STORAGE_BATCH_MS;

    // Debounced write queue (non-critical)
    this._writeQueue = new Map();   // key → value (null = delete)
    this._writeTimer = null;
    this._writing = null;
  }

  // ============================================================
  // READ
  // ============================================================
  async get(key) {
    if (key == null) return undefined;
    const o = await chrome.storage.local.get(key);
    return o[key];
  }

  /** Batch read N keys trong 1 IPC. */
  async getMany(keys) {
    if (!Array.isArray(keys) || keys.length === 0) return {};
    const o = await chrome.storage.local.get(keys);
    return o || {};
  }

  /** List key names (không values). */
  async list(prefix = "") {
    const all = await chrome.storage.local.get(null);
    return Object.keys(all).filter(k => k.startsWith(prefix));
  }

  /**
   * list cả keys + values trong 1 IPC.
   * Trả về object { key: value, ... } cho keys match prefix.
   */
  async listAll(prefix = "") {
    const all = await chrome.storage.local.get(null);
    const out = {};
    for (const k of Object.keys(all)) {
      if (k.startsWith(prefix)) out[k] = all[k];
    }
    return out;
  }

  // ============================================================
  // WRITE — immediate (critical data: vault, scenario save)
  // ============================================================
  async set(key, value) {
    if (key == null) return;

    if (value == null) {
      await chrome.storage.local.remove(key);
      return;
    }

    await chrome.storage.local.set({ [key]: value });
  }

  /** Batch write N key-value trong 1 IPC. Null value = delete. */
  async setMany(kv) {
    if (!kv || typeof kv !== "object") return;
    const keys = Object.keys(kv);
    if (keys.length === 0) return;

    const toSet = {};
    const toRemove = [];
    for (const k of keys) {
      const v = kv[k];
      if (v == null) toRemove.push(k);
      else toSet[k] = v;
    }

    if (Object.keys(toSet).length > 0) {
      await chrome.storage.local.set(toSet);
    }
    if (toRemove.length > 0) {
      await chrome.storage.local.remove(toRemove);
    }
  }

  async remove(key) {
    if (key == null) return;
    if (Array.isArray(key)) {
      if (key.length === 0) return;
      await chrome.storage.local.remove(key);
      return;
    }
    await chrome.storage.local.remove(key);
  }

  // ============================================================
  // DEBOUNCED WRITE QUEUE — non-critical data (checkpoint, cache)
  // ============================================================
  /**
   * Queue write; flush theo batch trong vòng `batchMs`.
   * Dùng cho non-critical data. Critical data (vault, scenario
   * user save) → dùng set() / setMany() trực tiếp.
   */
  queueSet(key, value) {
    if (key == null) return;
    this._writeQueue.set(key, value);

    if (this._writeTimer) return;
    this._writeTimer = setTimeout(() => {
      this._writeTimer = null;
      this._flushQueue().catch(() => {});
    }, this.batchMs);
  }

  async _flushQueue() {
    if (this._writing) return this._writing;
    if (this._writeQueue.size === 0) return;

    const batch = {};
    for (const [k, v] of this._writeQueue) batch[k] = v;
    this._writeQueue.clear();

    this._writing = this.setMany(batch)
      .catch((e) => {
        this.logger && this.logger.warn &&
          this.logger.warn(`[ChromeStorage] flush queue fail: ${e.message}`);
      })
      .finally(() => {
        this._writing = null;
        // Có write mới trong lúc flush → chạy tiếp
        if (this._writeQueue.size > 0) {
          this._flushQueue().catch(() => {});
        }
      });

    return this._writing;
  }

  /** Force flush pending queue (dùng trước khi SW suspend). */
  async flush() {
    if (this._writeTimer) {
      clearTimeout(this._writeTimer);
      this._writeTimer = null;
    }
    return this._flushQueue();
  }

  // ============================================================
  // TX — passthrough (giữ contract IStorage)
  // ============================================================
  async tx(fn) {
    return fn(this);
  }
}

// ============================================================
// MEMORY STORAGE — fallback cho test / non-chrome env
// ⭐ v3.18.0: có getMany / setMany / listAll / queueSet / flush
// ============================================================
export class MemoryStorage extends IStorage {
  constructor(initial = {}, opts = {}) {
    super();
    this.m = new Map(Object.entries(initial));
    this.logger = opts.logger || null;
  }

  async get(key) {
    return this.m.get(key);
  }

  async getMany(keys) {
    if (!Array.isArray(keys)) return {};
    const out = {};
    for (const k of keys) {
      if (this.m.has(k)) out[k] = this.m.get(k);
    }
    return out;
  }

  async set(key, value) {
    if (value == null) {
      this.m.delete(key);
      return;
    }
    this.m.set(key, value);
  }

  async setMany(kv) {
    if (!kv || typeof kv !== "object") return;
    for (const k of Object.keys(kv)) {
      const v = kv[k];
      if (v == null) this.m.delete(k);
      else this.m.set(k, v);
    }
  }

  async remove(key) {
    if (Array.isArray(key)) {
      for (const k of key) this.m.delete(k);
      return;
    }
    this.m.delete(key);
  }

  async list(prefix = "") {
    return [...this.m.keys()].filter(k => k.startsWith(prefix));
  }

  async listAll(prefix = "") {
    const out = {};
    for (const [k, v] of this.m) {
      if (k.startsWith(prefix)) out[k] = v;
    }
    return out;
  }

  // Non-critical queue = passthrough cho MemoryStorage
  async queueSet(key, value) {
    return this.set(key, value);
  }

  async flush() { /* no-op */ }

  async tx(fn) {
    return fn(this);
  }
}