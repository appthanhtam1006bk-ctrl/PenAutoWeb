// ============================================================
// PenAutoWeb — shared/sensitive.js
// ⭐ v3.99.0 — SENSITIVE VALUE TRACKING
//   · Giá trị từ Vault (credential) được đánh dấu "nhạy cảm" →
//     tự động redact ("***") khi đi qua checkpoint scope,
//     event step.end và JSON.stringify.
//   · Primitive (string/number/…) → bọc SensitiveValue
//     (valueOf/toString/toJSON) để so sánh/nối chuỗi vẫn chạy.
//   · Object/array → bọc Proxy: member access trả về giá trị
//     con đã đánh dấu (vd vault('x').password cũng nhạy cảm).
//   · Không đổi hành vi: giá trị thật vẫn dùng được trong
//     expression; chỉ redact khi serialize ra ngoài runtime.
// ============================================================

export const SENSITIVE_REDACTED = "***";

const SENSITIVE = new WeakSet();
const _wrapped = new WeakMap();

// ============================================================
// SENSITIVE VALUE (primitive wrapper)
// ============================================================
export class SensitiveValue {
  /**
   * @param {any} v
   */
  constructor(v) {
    this._value = v;
  }
  valueOf() { return this._value; }
  toString() { return String(this._value); }
  toJSON() { return SENSITIVE_REDACTED; }
}

// ============================================================
// MARK
// ============================================================
/**
 * Đánh dấu giá trị nhạy cảm (idempotent).
 *   primitive → SensitiveValue (WeakSet)
 *   object/array → Proxy (WeakSet) + member access tự đánh dấu
 * @param {any} v
 * @returns {any} giá trị gốc (object) hoặc wrapper (primitive)
 */
export function markSensitive(v) {
  if (v === null || v === undefined) return v;
  const t = typeof v;
  if (t === "function" || t === "symbol") return v;

  if (t !== "object") {
    const w = new SensitiveValue(v);
    SENSITIVE.add(w);
    return w;
  }

  const cached = _wrapped.get(v);
  if (cached) return cached;

  const proxy = new Proxy(v, {
    get(target, key, receiver) {
      if (typeof key === "symbol") return Reflect.get(target, key, receiver);
      const x = Reflect.get(target, key, receiver);
      if (typeof x === "function") return x;
      if (x === null || x === undefined) return x;
      if (typeof x === "object") {
        if (_wrapped.has(x)) return _wrapped.get(x);
        return markSensitive(x);
      }
      // primitive con → bọc để giữ dấu khi tách ra
      const w = new SensitiveValue(x);
      SENSITIVE.add(w);
      return w;
    }
  });
  SENSITIVE.add(proxy);
  _wrapped.set(v, proxy);
  return proxy;
}

// ============================================================
// QUERY / REDACT
// ============================================================
/** @param {any} v */
export function isSensitive(v) {
  return v !== null && v !== undefined
    && (typeof v === "object" || typeof v === "function")
    && SENSITIVE.has(v);
}

/**
 * Deep-copy có redact: mọi giá trị nhạy cảm → "***".
 * Dùng cho payload event / checkpoint / hiển thị UI.
 * @param {any} v
 * @returns {any}
 */
export function redact(v) {
  if (v === null || v === undefined) return v;
  if (isSensitive(v)) return SENSITIVE_REDACTED;
  const t = typeof v;
  if (t === "string" || t === "number" || t === "boolean" || t === "bigint") return v;
  if (t === "function" || t === "symbol") return undefined;
  if (Array.isArray(v)) {
    const out = new Array(v.length);
    for (let i = 0; i < v.length; i++) out[i] = redact(v[i]);
    return out;
  }
  if (v instanceof Date) return new Date(v.getTime());
  const out = {};
  for (const k of Object.keys(v)) out[k] = redact(v[k]);
  return out;
}
