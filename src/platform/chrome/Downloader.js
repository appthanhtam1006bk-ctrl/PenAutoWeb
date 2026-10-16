// ============================================================
// PenAutoWeb — platform/chrome/Downloader.js
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Tải file qua data URL (file < 2MB) — không cần offscreen
//   · File lớn → offscreen document tạo blob URL
//     → offscreen document TÁI SỬ DỤNG (không create lại)
//   · Revoke blob URL tự động qua chrome.downloads.onChanged
//     (thay vì setTimeout 60s)
//   · downloadFromURL — tải trực tiếp URL (không qua base64)
//   · Offscreen có retry 3× với backoff
//   · Validate base64 trước khi tải (tránh file hỏng im lặng)
//   · Cleanup offscreen doc khi không cần (SAU idle 5 phút)
// ============================================================

import { LIMITS } from "../../shared/constants.js";

// ============================================================
// CONSTANTS
// ============================================================
// Data URL threshold: base64 ~1.33× binary size.
// 2MB base64 ≈ 1.5MB binary. Vượt → offscreen.
const DATA_URL_SAFE_LIMIT = 2 * 1024 * 1024;

// Offscreen idle timeout — đóng doc sau 5 phút không dùng
const OFFSCREEN_IDLE_MS = 5 * 60 * 1000;

// Map<downloadId, blobUrl> — để revoke khi download xong
const _pendingBlobUrls = new Map();

// Track offscreen idle timer
let _offscreenIdleTimer = null;

// ============================================================
// OFFSCREEN LIFECYCLE
// ============================================================
async function hasOffscreen() {
  try {
    if (typeof chrome.offscreen.hasDocument === "function") {
      return await chrome.offscreen.hasDocument();
    }
    if (typeof chrome.offscreen.getContexts === "function") {
      const contexts = await chrome.offscreen.getContexts();
      return contexts.some(c => c.contextType === "OFFSCREEN_DOCUMENT");
    }
  } catch {}
  return false;
}

let _creating = null;

async function ensureOffscreen() {
  if (await hasOffscreen()) return;
  if (_creating) { await _creating; return; }

  _creating = chrome.offscreen.createDocument({
    url: "src/platform/chrome/offscreen.html",
    reasons: ["BLOBS"],
    justification: "Tạo blob URL cho file lớn cần tải xuống."
  });
  try { await _creating; }
  finally { _creating = null; }
}

/**
 * Đóng offscreen document (giải phóng memory) khi idle.
 */
async function closeOffscreenIfIdle() {
  try {
    if (await hasOffscreen()) {
      await chrome.offscreen.closeDocument();
    }
  } catch {}
}

function scheduleOffscreenClose() {
  if (_offscreenIdleTimer) clearTimeout(_offscreenIdleTimer);
  _offscreenIdleTimer = setTimeout(() => {
    _offscreenIdleTimer = null;
    // Chỉ đóng nếu không còn pending blob URLs
    if (_pendingBlobUrls.size === 0) {
      closeOffscreenIfIdle().catch(() => {});
    } else {
      // Còn file đang chờ → kiểm tra lại sau 1 phút
      scheduleOffscreenClose();
    }
  }, OFFSCREEN_IDLE_MS);
}

// ============================================================
// OFFSCREEN MESSAGING
// ============================================================
async function askOffscreen(payload, timeoutMs = 10000) {
  return new Promise((resolve) => {
    let done = false;
    const t = setTimeout(() => {
      if (done) return;
      done = true;
      resolve({ ok: false, error: "offscreen timeout" });
    }, timeoutMs);

    try {
      chrome.runtime.sendMessage(payload, (resp) => {
        if (done) return;
        done = true;
        clearTimeout(t);
        if (chrome.runtime.lastError) {
          return resolve({ ok: false, error: chrome.runtime.lastError.message });
        }
        resolve(resp || { ok: false, error: "offscreen no response" });
      });
    } catch (e) {
      if (done) return;
      done = true;
      clearTimeout(t);
      resolve({ ok: false, error: e.message });
    }
  });
}

// ============================================================
// BLOB URL REVOKE — qua downloads.onChanged
// ============================================================
// Đăng ký 1 lần duy nhất cho toàn bộ session
(function _bindDownloadListener() {
  if (typeof chrome === "undefined" || !chrome.downloads) return;
  try {
    chrome.downloads.onChanged.addListener((delta) => {
      if (!delta || delta.id == null) return;
      const blobUrl = _pendingBlobUrls.get(delta.id);
      if (!blobUrl) return;

      const isDone = delta.state && (delta.state.current === "complete" || delta.state.current === "interrupted");
      if (!isDone) return;

      // Revoke blob URL
      _pendingBlobUrls.delete(delta.id);
      askOffscreen({ target: "offscreen", type: "revoke-blob-url", url: blobUrl }, 2000)
        .catch(() => {});

      // Nếu không còn URL pending → schedule close offscreen
      if (_pendingBlobUrls.size === 0) {
        scheduleOffscreenClose();
      }
    });
  } catch {}
})();

// ============================================================
// PUBLIC — VALIDATE + DOWNLOAD
// ============================================================
/**
 * Validate base64 string — tránh tải file hỏng im lặng.
 * @throws {Error}
 */
function _validateBase64(base64, filename) {
  if (!base64 || typeof base64 !== "string") {
    throw new Error(
      `downloadBase64: "${filename}" — base64 rỗng hoặc không phải string`
    );
  }
  if (base64.length < 16) {
    throw new Error(
      `downloadBase64: "${filename}" — base64 quá ngắn (${base64.length} ký tự). File có thể bị hỏng.`
    );
  }
  // Quick check: base64 chỉ chứa A-Za-z0-9+/= và whitespace
  if (!/^[A-Za-z0-9+/=\s]+$/.test(base64.slice(0, 256))) {
    throw new Error(
      `downloadBase64: "${filename}" — base64 có ký tự không hợp lệ. File có thể bị hỏng.`
    );
  }
}

/**
 * Tải file binary (base64).
 * @param {string} base64
 * @param {string} filename
 * @param {string} mime
 * @returns {Promise<number>} — downloadId
 */
export async function downloadBase64(base64, filename, mime) {
  _validateBase64(base64, filename);

  // ─── Case 1: nhỏ → data URL (không cần offscreen) ───
  if (base64.length < DATA_URL_SAFE_LIMIT) {
    const dataUrl = `data:${mime};base64,${base64}`;
    try {
      return await chrome.downloads.download({
        url: dataUrl,
        filename,
        saveAs: false
      });
    } catch (e) {
      throw new Error(`downloadBase64 (data URL) thất bại: ${e.message}`, { cause: e });
    }
  }

  // ─── Case 2: lớn → offscreen blob URL ───
  await ensureOffscreen();

  // Retry 3× với backoff
  const RETRY_DELAYS = [200, 500, 1000];
  let lastErr = null;
  let blobUrl = null;

  for (let attempt = 0; attempt < RETRY_DELAYS.length + 1; attempt++) {
    const resp = await askOffscreen({
      target: "offscreen",
      type: "make-blob-url",
      base64,
      mime
    });
    if (resp && resp.ok && resp.url) {
      blobUrl = resp.url;
      break;
    }
    lastErr = (resp && resp.error) || "unknown";
    if (attempt < RETRY_DELAYS.length) {
      await new Promise(r => setTimeout(r, RETRY_DELAYS[attempt]));
    }
  }

  if (!blobUrl) {
    throw new Error(
      `downloadBase64: file lớn ` +
      `(~${Math.round(base64.length * 0.75 / 1024)} KB) ` +
      `và offscreen không khả dụng sau 4 lần thử: ${lastErr}`
    );
  }

  try {
    const downloadId = await chrome.downloads.download({
      url: blobUrl,
      filename,
      saveAs: false
    });
    // Track để revoke sau khi download xong
    _pendingBlobUrls.set(downloadId, blobUrl);
    return downloadId;
  } catch (e) {
    // Revoke ngay nếu không start được
    askOffscreen({ target: "offscreen", type: "revoke-blob-url", url: blobUrl }, 2000)
      .catch(() => {});
    throw new Error(`downloadBase64 (blob URL) thất bại: ${e.message}`, { cause: e });
  }
}

/**
 * Tải file text — data URL với encodeURIComponent.
 */
export async function downloadText(text, filename, mime) {
  if (text == null) throw new Error("downloadText: text rỗng");
  const m = mime || "text/plain";
  const dataUrl = `data:${m};charset=utf-8,` + encodeURIComponent(text);
  return chrome.downloads.download({
    url: dataUrl,
    filename,
    saveAs: false
  });
}

/**
 * ⭐ v3.18.0 — Tải từ URL trực tiếp (không qua base64).
 * Dùng khi caller đã có URL công khai (VD: fetch API, signed URL).
 * Tiết kiệm: không cần đọc base64, không cần offscreen, tiết kiệm RAM.
 */
export async function downloadFromURL(url, filename, opts = {}) {
  if (!url || typeof url !== "string") {
    throw new Error("downloadFromURL: thiếu url");
  }
  // Chỉ cho phép http(s) và data:
  if (!/^(https?:|data:)/i.test(url)) {
    throw new Error(`downloadFromURL: scheme không hỗ trợ (${url.slice(0, 30)}…)`);
  }
  return chrome.downloads.download({
    url,
    filename,
    saveAs: opts.saveAs === true
  });
}