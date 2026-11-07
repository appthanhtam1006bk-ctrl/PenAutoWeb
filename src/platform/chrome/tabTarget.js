// ============================================================
// PenAutoWeb — platform/chrome/tabTarget.js
// ⭐ v3.108.0 — Chọn tab đích THUẦN (không gọi chrome.*)
//   Dùng bởi background.js khi "Tab active" không phải tab web
//   (Designer/extension page) hoặc sau khi SW bị Chrome cho ngủ:
//   chọn tab web đã dùng gần nhất thay vì trả null.
// ============================================================

/**
 * Tab này có dùng được cho RPA/recorder không?
 * @param {string} url
 * @returns {boolean}
 */
export function isUsableTabUrl(url) {
  if (!url) return false;
  return !(
    url.startsWith("chrome-extension://") ||
    url.startsWith("chrome://") ||
    url.startsWith("edge://") ||
    url.startsWith("about:") ||
    url.startsWith("devtools://") ||
    url.startsWith("view-source:") ||
    url.startsWith("chrome-search://")
  );
}

/**
 * Chọn tab đích tốt nhất trong danh sách tab.
 * Ưu tiên: preferredId (còn tồn tại) → tab web đang active (cửa sổ khác)
 * → tab web có lastAccessed lớn nhất → tab web đầu tiên.
 *
 * @param {Array<{id?: number, url?: string, active?: boolean, lastAccessed?: number}>} tabs Chrome Tab[]
 * @param {number|null} [preferredId] tab đã nhớ (activeTabId cũ)
 * @returns {number|null} tab id hoặc null nếu không có tab web
 */
export function pickUsableTab(tabs, preferredId = null) {
  const usable = (Array.isArray(tabs) ? tabs : [])
    .filter((t) => t && Number.isInteger(t.id) && isUsableTabUrl(t.url));
  if (!usable.length) return null;

  if (Number.isInteger(preferredId)) {
    const pref = usable.find((t) => t.id === preferredId);
    if (pref) return pref.id;
  }

  const active = usable.find((t) => t.active === true);
  if (active) return active.id;

  let best = usable[0];
  for (const t of usable) {
    if ((t.lastAccessed || 0) > (best.lastAccessed || 0)) best = t;
  }
  return best.id;
}
