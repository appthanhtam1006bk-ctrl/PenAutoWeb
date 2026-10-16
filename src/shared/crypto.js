// ============================================================
// PenAutoWeb — crypto.js
// ============================================================

const enc = new TextEncoder();
const dec = new TextDecoder();

// Chunk size cho String.fromCharCode.apply()
// 0x8000 = 32768 — an toàn trên mọi trình duyệt hiện đại.
// (Spread operator sẽ throw RangeError với buffer > ~65K phần tử.)
const CHUNK = 0x8000;

// ============================================================
// KEY DERIVATION
// ============================================================
async function deriveKey(passphrase, salt) {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 150000, hash: "SHA-256" },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

// ============================================================
// BASE64 ⭐ v3.6.1: chunked
// ============================================================
/**
 * Encode Uint8Array → base64 (không qua spread → không overflow).
 * Chấp nhận ArrayBuffer | Uint8Array | TypedArray.
 */
export function toB64(buf) {
  if (buf == null) return "";
  const bytes = buf instanceof Uint8Array
    ? buf
    : new Uint8Array(buf);              // ArrayBuffer → Uint8Array

  // Chunked String.fromCharCode.apply để tránh tràn stack
  const parts = [];
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const slice = bytes.subarray(i, i + CHUNK);
    parts.push(String.fromCharCode.apply(null, slice));
  }
  return btoa(parts.join(""));
}

/**
 * Decode base64 → Uint8Array.
 * Không dùng Uint8Array.from(atob(s), cb) vì cb chạy cho từng ký tự
 * (chậm với chuỗi lớn). Vòng lặp for nhanh hơn, bộ nhớ ổn định.
 */
export function fromB64(s) {
  if (!s || typeof s !== "string") return new Uint8Array(0);
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// ============================================================
// ENCRYPT / DECRYPT — JSON (dùng cho vault)
// ============================================================
/**
 * Mã hoá object JSON bằng AES-GCM. Trả về blob có thể JSON.stringify.
 * @param {any} obj - object cần mã hoá
 * @param {string} passphrase
 * @returns {Promise<{v:number, salt:string, iv:string, ct:string}>}
 */
export async function encryptJSON(obj, passphrase) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const data = enc.encode(JSON.stringify(obj));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data);
  return {
    v: 1,
    salt: toB64(salt),
    iv: toB64(iv),
    ct: toB64(ct)
  };
}

/**
 * Giải mã blob từ encryptJSON. Throw khi passphrase sai.
 */
export async function decryptJSON(blob, passphrase) {
  if (!blob || blob.v !== 1) throw new Error("Blob format không hỗ trợ");
  const salt = fromB64(blob.salt);
  const iv = fromB64(blob.iv);
  const ct = fromB64(blob.ct);
  const key = await deriveKey(passphrase, salt);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return JSON.parse(dec.decode(pt));
}

// ============================================================
// ENCRYPT / DECRYPT — RAW BYTES ⭐ v3.6.1
// Dùng cho file binary (XLSX, ảnh) nếu cần mã hoá tại chỗ.
// ============================================================
/**
 * Mã hoá Uint8Array → blob {v, salt, iv, ct} (base64).
 */
export async function encryptBytes(bytes, passphrase) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data);
  return {
    v: 1,
    salt: toB64(salt),
    iv: toB64(iv),
    ct: toB64(ct)
  };
}

/**
 * Giải mã blob → Uint8Array (raw binary).
 */
export async function decryptBytes(blob, passphrase) {
  if (!blob || blob.v !== 1) throw new Error("Blob format không hỗ trợ");
  const salt = fromB64(blob.salt);
  const iv = fromB64(blob.iv);
  const ct = fromB64(blob.ct);
  const key = await deriveKey(passphrase, salt);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return new Uint8Array(pt);
}