// ============================================================
// PenAutoWeb — Scope
// ⭐ v3.18.0 — MASTER UPGRADE
//   · snapshot({partial, lazy}) — 2 mode tiết kiệm
//       partial: skip function/symbol/DOM/class → checkpoint-safe
//       lazy: Proxy resolve on-access (cho scope rất lớn)
//   · Safe clone: Date/RegExp/Error/plain object/array
//   · WeakRef tracking — không thực sự cần cho scope, bỏ qua
//   · Giữ 100%: get/set/setClimbing/setGlobal/has/_internal
// ============================================================

import { isSensitive, SENSITIVE_REDACTED } from "../../shared/sensitive.js";

const SKIP = Symbol("paw.skip");

// ============================================================
// SAFE CLONE — partial vs full
// ============================================================
function safeClone(v, partial) {
  if (v === null || v === undefined) return v;
  // ⭐ v3.99.0 — giá trị nhạy cảm (Vault) luôn redact trong
  // mọi bản clone serialize (partial/lazy); snapshot full giữ
  // nguyên ref (không serialize — backward-compat)
  if (isSensitive(v)) return SENSITIVE_REDACTED;
  const t = typeof v;
  if (t === "string" || t === "number" || t === "boolean" || t === "bigint") return v;
  if (t === "function" || t === "symbol") return partial ? SKIP : v;

  if (Array.isArray(v)) {
    const out = new Array(v.length);
    for (let i = 0; i < v.length; i++) {
      const c = safeClone(v[i], partial);
      if (c !== SKIP) out[i] = c;
    }
    return out;
  }

  if (v instanceof Date) return new Date(v.getTime());

  if (v instanceof RegExp) {
    return partial ? SKIP : new RegExp(v.source, v.flags);
  }

  if (v instanceof Error) {
    return {
      __isError: true,
      name: v.name,
      message: v.message,
      code: v.code || null
    };
  }

  // DOM Node
  if (typeof Node !== "undefined" && v instanceof Node) return SKIP;

  const proto = Object.getPrototypeOf(v);
  if (proto === Object.prototype || proto === null) {
    const out = {};
    for (const k of Object.keys(v)) {
      const c = safeClone(v[k], partial);
      if (c !== SKIP) out[k] = c;
    }
    return out;
  }

  // Class instance → partial skip, full giữ ref
  return partial ? SKIP : v;
}

// ============================================================
// SCOPE CLASS
// ============================================================
export class Scope {
  /**
   * @param {Scope|null} [parent]
   * @param {Object<string, any>} [initial]
   * @param {Object<string, any>} [opts] - { internal?: boolean }
   */
  constructor(parent = null, initial = {}, opts = {}) {
    this.parent = parent;
    this.vars = Object.create(null);
    this._internal = opts.internal === true;
    this._depth = parent ? ((/** @type {any} */ (parent))._depth + 1) : 0;
    if (initial) {
      const keys = Object.keys(initial);
      for (let i = 0; i < keys.length; i++) {
        this.vars[keys[i]] = initial[keys[i]];
      }
    }
  }

  // ============================================================
  // LOOKUP
  // ============================================================
  get(name) {
    if (name in this.vars) return this.vars[name];
    if (this.parent) return this.parent.get(name);
    return undefined;
  }

  has(name) {
    return (name in this.vars)
      || (this.parent ? this.parent.has(name) : false);
  }

  // ============================================================
  // WRITE
  // ============================================================
  /** Local-only — loop var, catch var, internal ($index, $error…) */
  set(name, v) { this.vars[name] = v; }

  /**
   * Climbing: ghi vào binding gần nhất trong chain, chưa có thì tạo
   * ở scope non-internal gần nhất. Dùng cho USER-VAR (set/math/extract…).
   */
  setClimbing(name, v) {
    let s = /** @type {Scope} */ (this);
    let createTarget = null;
    while (s) {
      if (name in s.vars) { s.vars[name] = v; return; }
      if (!s._internal && !createTarget) createTarget = s;
      s = s.parent;
    }
    (createTarget || this).vars[name] = v;
  }

  /** Global: ghi vào scope gốc (root). */
  setGlobal(name, v) {
    let s = /** @type {Scope} */ (this);
    while (s.parent) s = s.parent;
    s.vars[name] = v;
  }

  // ============================================================
  // SNAPSHOT
  // ============================================================
  /**
   * @param {Object<string, any>} [opts]
   *   · partial?: boolean — skip non-serializable (DOM/function/class)
   *     → dùng cho checkpoint (mặc định false = giữ ref, backward-compat)
   *   · lazy?: boolean — trả về Proxy resolve on-access
   *     → dùng khi scope rất lớn, chỉ 1 số var được đọc
   */
  snapshot(opts = {}) {
    const partial = opts.partial === true;
    const lazy = opts.lazy === true;
    if (lazy) return this._lazySnapshot(partial);
    return this._eagerSnapshot(partial);
  }

  _eagerSnapshot(partial) {
    const out = {};
    const chain = [];
    let s = /** @type {Scope} */ (this);
    while (s) { chain.unshift(s); s = s.parent; }

    for (let i = 0; i < chain.length; i++) {
      const sc = chain[i];
      const keys = Object.keys(sc.vars);
      for (let j = 0; j < keys.length; j++) {
        const key = keys[j];
        if (partial) {
          const c = safeClone(sc.vars[key], true);
          if (c !== SKIP) out[key] = c;
        } else {
          out[key] = sc.vars[key];
        }
      }
    }
    return out;
  }

  _lazySnapshot(partial) {
    const self = this;
    const keys = this._collectKeys();
    return new Proxy(Object.create(null), {
      get(_, key) {
        if (typeof key !== "string") return undefined;
        const v = self.get(key);
        if (!partial) return v;
        const c = safeClone(v, true);
        return c === SKIP ? undefined : c;
      },
      has(_, key) {
        return typeof key === "string" && self.has(key);
      },
      ownKeys() { return keys.slice(); },
      getOwnPropertyDescriptor(_, key) {
        if (typeof key === "string" && self.has(key)) {
          return { enumerable: true, configurable: true, writable: false };
        }
        return undefined;
      },
      set() { return false; } // immutable proxy
    });
  }

  _collectKeys() {
    const set = new Set();
    let s = /** @type {Scope} */ (this);
    while (s) {
      const keys = Object.keys(s.vars);
      for (let i = 0; i < keys.length; i++) set.add(keys[i]);
      s = s.parent;
    }
    return [...set];
  }
}