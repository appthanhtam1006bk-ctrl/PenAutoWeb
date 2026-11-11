// ============================================================
// PenAutoWeb — content/namespace.js
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Version 3.18.0 (đồng bộ với shared/constants.js)
//   · Sentinel kép: window.__PenAutoWeb + Symbol.for("paw_loaded")
//     → chống double-inject an toàn kể cả khi page có
//     window.__PenAutoWeb giả (isolated world bảo vệ).
//   · Thêm _loaded, _loadedAt, _injectCount (debug)
//   · Thêm cleanup registry — content script có thể đăng ký
//     cleanup fn để gọi khi SW yêu cầu (VD: đóng dialog khi
//     tab sắp bị abort).
//   · Giữ 100% MSG contract với content script (CS_ACTION,
//     CS_PING, CS_READY, SCREENSHOT, WAIT_NET).
// ============================================================
(function () {
  // ─── Sentinel 1: window object (isolated world) ───────────
  if (window.__PenAutoWeb && window.__PenAutoWeb._loaded === true) {
    // Đã load → chỉ tăng counter, không re-init
    try { window.__PenAutoWeb._injectCount = (window.__PenAutoWeb._injectCount || 0) + 1; } catch {}
    return;
  }

  // ─── Sentinel 2: Symbol.for (cross-realm safety) ──────────
  const SENTINEL = Symbol.for("paw_content_loaded");
  try {
    if (window[SENTINEL] && window[SENTINEL]._loaded === true) return;
  } catch {}

  const NOW = Date.now();

  const NS = {
    // ─── Meta ───────────────────────────────────────────────
    version: "3.112.0",
    _loaded: true,
    _loadedAt: NOW,
    _injectCount: 1,

    // ─── MSG types (subset — chỉ những gì content script dùng) ─
    MSG: {
      // Bootstrap
      CS_ACTION:  "paw.cs.action",   // background → content: dispatch action
      CS_PING:    "paw.cs.ping",     // background → content: ping sẵn sàng
      CS_READY:   "paw.cs.ready",    // content → background: báo đã load

      // Actions
      SCREENSHOT: "paw.screenshot",  // content → background: chụp màn hình
      WAIT_NET:   "paw.waitNet",     // content → background: chờ request

      // Recorder (v3.101.0)
      REC_EVENT:  "paw.rec.event"    // content → background: sự kiện ghi được
    },

    // ─── Namespaces con — fill bởi selector.js + actions.js ─
    utils: {},
    selector: {},
    actions: {},

    // ─── Cleanup registry ───────────────────────────────────
    // Các module con có thể đăng ký cleanup fn để gọi khi cần
    // (VD: dialog đóng khi background yêu cầu abort flow)
    _cleanups: new Set(),

    /**
     * Đăng ký cleanup fn. Trả về hàm unregister.
     * @param {Function} fn
     * @returns {Function}
     */
    registerCleanup(fn) {
      if (typeof fn !== "function") return () => {};
      NS._cleanups.add(fn);
      return () => NS._cleanups.delete(fn);
    },

    /**
     * Chạy tất cả cleanup. Gọi khi:
     *   · beforeunload (tab navigate)
     *   · background yêu cầu (EVAL cleanup cmd)
     * Idempotent — có thể gọi nhiều lần.
     */
    runCleanups() {
      const list = [...NS._cleanups];
      NS._cleanups.clear();
      for (const fn of list) {
        try { fn(); } catch {}
      }
    },

    /**
     * Debug snapshot — cho background query khi cần.
     */
    _snapshot() {
      return {
        version: NS.version,
        loadedAt: NS._loadedAt,
        injectCount: NS._injectCount,
        cleanups: NS._cleanups.size,
        hasActions: Object.keys(NS.actions).length > 0,
        hasSelector: Object.keys(NS.selector).length > 0
      };
    }
  };

  window.__PenAutoWeb = NS;

  // ─── Gắn Symbol.for cho cross-realm detection ─────────────
  try { window[SENTINEL] = NS; } catch {}

  // ─── Auto-cleanup khi tab navigate/đóng ───────────────────
  try {
    window.addEventListener("beforeunload", () => NS.runCleanups(), { once: true });
    window.addEventListener("pagehide",     () => NS.runCleanups(), { once: true });
  } catch {}
})();
