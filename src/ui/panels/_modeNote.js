// ============================================================
// PenAutoWeb — Shared "Config riêng cho mode X" notice
// ------------------------------------------------------------
// Mọi master panel có config độc lập theo mode đều dùng đúng MỘT
// component này thay vì tự viết <div class="xx-hint-box info">.
//
//   · Markup đồng nhất: icon SVG currentColor + nhãn mode in đậm
//   · Style đồng nhất: .pf-mode-note (định nghĩa ở _baseCss.js)
//   · Có override theme sáng (body.theme-light) ngay trong base CSS
//
// Nhãn mode lấy đúng chuỗi hiển thị trên mode selector của panel.
// ============================================================

// ViewBox 16 — vòng tròn + chấm + thân chữ "i" (stroke dùng currentColor).
// Kích thước hiển thị thu nhỏ bằng CSS (.pf-mode-note > svg).
const MODE_NOTE_ICON = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="8" cy="8" r="6.25"/><circle cx="8" cy="4.9" r=".9" fill="currentColor" stroke="none"/><path d="M8 7.3v4" stroke-linecap="round"/></svg>`;

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

/**
 * HTML thông báo "Config riêng cho mode <label> — không ảnh hưởng mode khác".
 * @param {string} label — tên mode hiển thị (VD: "Mảng", "Có điều kiện").
 * @returns {string}
 */
export function modeNote(label) {
  return `<div class="pf-mode-note">${MODE_NOTE_ICON}<span>Config riêng cho mode <b>${esc(label)}</b> — không ảnh hưởng mode khác.</span></div>`;
}

export { MODE_NOTE_ICON };
