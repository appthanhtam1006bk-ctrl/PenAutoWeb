// ============================================================
// PenAutoWeb — Checkpoint
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Debounce 2s + batch flush (16 flow/lần)
//   · LRU 50 flow (GC index)
//   · Idempotent resume — auto-migrate v1 → v2
//   · Pending-first load: đọc pending trước storage
//   · Serialize flush qua promise chain — không race
//   · setMany nếu storage hỗ trợ (fallback individual set)
// ============================================================

import { k, LIMITS } from "../../shared/constants.js";

const STORAGE_PREFIX    = "checkpoint:";
const INDEX_KEY         = "checkpoint:index";
const FORMAT_VERSION    = 2;

// ============================================================
// CHECKPOINT CLASS
// ============================================================
export class Checkpoint {
  /**
   * @param {import("../../adapters/interfaces/IStorage.js").IStorage} storage
   * @param {Object<string, any>} [opts]
   *   · debounceMs?: number
   *   · batchSize?: number
   *   · lruSize?: number
   *   · logger?: Logger
   */
  constructor(storage, opts = {}) {
    this.storage = storage;
    this.logger = opts.logger || null;

    this.debounceMs = Number.isFinite(opts.debounceMs) ? opts.debounceMs : LIMITS.CHECKPOINT_DEBOUNCE_MS;
    this.batchSize  = Number.isFinite(opts.batchSize)  ? opts.batchSize  : LIMITS.CHECKPOINT_BATCH_SIZE;
    this.lruSize    = Number.isFinite(opts.lruSize)    ? opts.lruSize    : LIMITS.CHECKPOINT_LRU;

    this._pending    = new Map();       // flowId → data
    this._timers     = new Map();       // flowId → timerId
    this._flushChain = Promise.resolve();
    this._indexLock  = Promise.resolve();
  }

  // ============================================================
  // PUBLIC — SAVE (debounced)
  // ============================================================
  /**
   * @param {string} flowId
   * @param {Object<string, any>} [opts]
   */
  async save(flowId, { stepIndex, scope } = {}) {
    if (!flowId) return;

    const data = {
      v: FORMAT_VERSION,
      stepIndex: Number.isFinite(stepIndex) ? stepIndex : 0,
      scope: scope || null,
      ts: Date.now(),
      flowId
    };
    this._pending.set(flowId, data);

    // Batch đủ lớn → flush ngay
    if (this._pending.size >= this.batchSize) {
      this._scheduleFlush();
      return;
    }

    // Debounce per-flow
    if (!this._timers.has(flowId)) {
      const t = setTimeout(() => {
        this._timers.delete(flowId);
        this._scheduleFlush();
      }, this.debounceMs);
      this._timers.set(flowId, t);
    }
  }

  // ============================================================
  // PUBLIC — FORCE FLUSH
  // ============================================================
  async flush(flowId) {
    if (flowId) {
      const t = this._timers.get(flowId);
      if (t) { clearTimeout(t); this._timers.delete(flowId); }
    }
    return this._scheduleFlush();
  }

  async flushAll() {
    for (const t of this._timers.values()) clearTimeout(t);
    this._timers.clear();
    return this._scheduleFlush();
  }

  // ============================================================
  // PUBLIC — LOAD (pending-first)
  // ============================================================
  async load(flowId) {
    if (!flowId) return null;

    // Pending luôn mới nhất
    if (this._pending.has(flowId)) {
      return this._migrate(this._pending.get(flowId));
    }

    try {
      const raw = await this.storage.get(k(STORAGE_PREFIX + flowId));
      if (!raw) return null;
      return this._migrate(raw);
    } catch (e) {
      this.logger && this.logger.warn &&
        this.logger.warn(`[checkpoint] load ${flowId} lỗi: ${e.message}`);
      return null;
    }
  }

  // ============================================================
  // PUBLIC — CLEAR
  // ============================================================
  async clear(flowId) {
    if (!flowId) return;
    this._pending.delete(flowId);
    const t = this._timers.get(flowId);
    if (t) { clearTimeout(t); this._timers.delete(flowId); }

    try {
      await this.storage.set(k(STORAGE_PREFIX + flowId), null);
      await this._removeFromIndex(flowId);
    } catch (e) {
      this.logger && this.logger.warn &&
        this.logger.warn(`[checkpoint] clear ${flowId} lỗi: ${e.message}`);
    }
  }

  // ============================================================
  // PUBLIC — LIST
  // ============================================================
  async listFlowIds() {
    try {
      const prefix = k(STORAGE_PREFIX);
      const keys = await this.storage.list(prefix);
      return keys
        .map(key => key.slice(prefix.length))
        .filter(Boolean);
    } catch (e) {
      this.logger && this.logger.warn &&
        this.logger.warn(`[checkpoint] list lỗi: ${e.message}`);
      return [];
    }
  }

  // ============================================================
  // PUBLIC — STATS
  // ============================================================
  getPendingCount() {
    return this._pending.size;
  }

  // ============================================================
  // INTERNAL — FLUSH
  // ============================================================
  _scheduleFlush() {
    this._flushChain = this._flushChain
      .then(() => this._doFlush())
      .catch((e) => {
        this.logger && this.logger.warn &&
          this.logger.warn(`[checkpoint] flush chain lỗi: ${e.message}`);
      });
    return this._flushChain;
  }

  async _doFlush() {
    if (this._pending.size === 0) return;

    const batch = [...this._pending.entries()];
    this._pending.clear();

    const kv = {};
    for (const [flowId, data] of batch) {
      kv[k(STORAGE_PREFIX + flowId)] = data;
    }

    try {
      if (typeof this.storage.setMany === "function") {
        await this.storage.setMany(kv);
      } else {
        // Fallback: individual set trong cùng tick — browser sẽ batch
        for (const [key, value] of Object.entries(kv)) {
          await this.storage.set(key, value);
        }
      }
      await this._updateIndex(batch);
      await this._gcIfNeeded();
    } catch (e) {
      this.logger && this.logger.warn &&
        this.logger.warn(`[checkpoint] flush lỗi: ${e.message}, re-queue ${batch.length} pending`);
      // Re-queue để thử lại
      for (const [flowId, data] of batch) {
        if (!this._pending.has(flowId)) this._pending.set(flowId, data);
      }
      throw e;
    }
  }

  // ============================================================
  // INDEX MANAGEMENT
  // ============================================================
  async _readIndex() {
    try {
      const raw = await this.storage.get(k(INDEX_KEY));
      if (!raw || raw.v !== FORMAT_VERSION || !Array.isArray(raw.items)) {
        return { v: FORMAT_VERSION, items: [] };
      }
      return raw;
    } catch {
      return { v: FORMAT_VERSION, items: [] };
    }
  }

  async _updateIndex(batch) {
    this._indexLock = this._indexLock
      .then(async () => {
        const index = await this._readIndex();
        const map = new Map(index.items.map(it => [it.flowId, it]));
        for (const [flowId, data] of batch) {
          map.set(flowId, {
            flowId,
            ts: data.ts,
            stepIndex: data.stepIndex
          });
        }
        const items = [...map.values()].sort((a, b) => b.ts - a.ts);
        await this.storage.set(k(INDEX_KEY), { v: FORMAT_VERSION, items });
      })
      .catch((e) => {
        this.logger && this.logger.warn &&
          this.logger.warn(`[checkpoint] updateIndex lỗi: ${e.message}`);
      });
    return this._indexLock;
  }

  async _removeFromIndex(flowId) {
    this._indexLock = this._indexLock
      .then(async () => {
        const index = await this._readIndex();
        const items = index.items.filter(it => it.flowId !== flowId);
        if (items.length !== index.items.length) {
          await this.storage.set(k(INDEX_KEY), { v: FORMAT_VERSION, items });
        }
      })
      .catch(() => {});
    return this._indexLock;
  }

  async _gcIfNeeded() {
    const index = await this._readIndex();
    if (index.items.length <= this.lruSize) return;

    const toRemove = index.items.slice(this.lruSize);
    for (const item of toRemove) {
      try {
        await this.storage.set(k(STORAGE_PREFIX + item.flowId), null);
      } catch { /* swallow */ }
    }
    const kept = index.items.slice(0, this.lruSize);
    await this.storage.set(k(INDEX_KEY), { v: FORMAT_VERSION, items: kept });

    this.logger && this.logger.debug &&
      this.logger.debug(`[checkpoint] GC xoá ${toRemove.length} checkpoint cũ`);
  }

  // ============================================================
  // MIGRATION v1 → v2 (idempotent)
  // ============================================================
  _migrate(raw) {
    if (!raw) return null;
    if (raw.v === FORMAT_VERSION) return raw;
    // v1: { stepIndex, scope, ts }
    return {
      v: FORMAT_VERSION,
      stepIndex: Number.isFinite(raw.stepIndex) ? raw.stepIndex : 0,
      scope: raw.scope || null,
      ts: raw.ts || Date.now(),
      flowId: raw.flowId || null
    };
  }
}