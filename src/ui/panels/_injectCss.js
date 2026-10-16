// ============================================================
// PenAutoWeb — CSS Injector
// Inject <style> idempotent — dùng chung cho mọi panel.
//
// Cách dùng:
//   import { injectCss } from "./_injectCss.js";
//   const MY_CSS = /* css */ `
//     .my-class { color: red; }
//   `;
//   injectCss("paw-panel-mytype", MY_CSS);
//
// Quy ước ID:
//   · paw-panel-base       — shared (inject 1 lần)
//   · paw-panel-<type>     — panel-specific (VD: paw-panel-table)
//
// Đặc điểm:
//   · Idempotent — gọi nhiều lần với cùng id → chỉ inject 1 lần
//   · Synchronous — không FOUC, không fetch
//   · Không unload — CSS sống cùng lifetime của extension page
//   · Safe khi document chưa sẵn sàng (headless/test context)
//
// ============================================================

// Set các id đã inject trong session này — tránh check DOM mỗi lần
const _injected = new Set();

/**
 * Inject CSS string vào document.head dưới dạng <style>.
 * Idempotent — an toàn khi gọi nhiều lần với cùng id.
 *
 * @param {string} id  — DOM id cho <style> tag (VD: "paw-panel-table")
 * @param {string} css — CSS string
 * @returns {void}
 */
export function injectCss(id, css) {
  // Guard: id/css phải hợp lệ
  if (!id || typeof id !== "string") {
    console.warn("[PAW][injectCss] id không hợp lệ:", id);
    return;
  }
  if (typeof css !== "string" || !css) {
    console.warn(`[PAW][injectCss:${id}] css rỗng hoặc không phải string`);
    return;
  }

  // Đã inject trong session → skip
  if (_injected.has(id)) return;

  // Guard: không có document (SW, worker, test context) → skip an toàn
  if (typeof document === "undefined" || !document.head) {
    _injected.add(id); // đánh dấu để không retry vô ích
    return;
  }

  // Đã có <style> trong DOM (VD: hot reload) → đánh dấu, skip
  if (document.getElementById(id)) {
    _injected.add(id);
    return;
  }

  // Tạo <style> tag
  const style = document.createElement("style");
  style.id = id;
  style.textContent = css;
  document.head.appendChild(style);

  _injected.add(id);
}

/**
 * Kiểm tra 1 id đã inject chưa (dùng cho test/debug).
 * @param {string} id
 * @returns {boolean}
 */
export function isInjected(id) {
  return _injected.has(id);
}