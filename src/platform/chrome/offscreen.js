// ============================================================
// PenAutoWeb — Offscreen Document
// Nhiệm vụ: tạo blob URL từ base64 (vì MV3 SW không có
// URL.createObjectURL). Nhận message từ background SW.
// ============================================================

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target !== "offscreen") return;

  if (msg.type === "make-blob-url") {
    try {
      const { base64, mime } = msg;
      const bin = atob(base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: mime || "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      sendResponse({ ok: true, url });
    } catch (e) {
      sendResponse({ ok: false, error: e.message });
    }
    return true;
  }

  if (msg.type === "revoke-blob-url") {
    try {
      URL.revokeObjectURL(msg.url);
      sendResponse({ ok: true });
    } catch (e) {
      sendResponse({ ok: false, error: e.message });
    }
    return true;
  }
});