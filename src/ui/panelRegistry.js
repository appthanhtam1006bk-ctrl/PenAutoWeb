// ============================================================
// PenAutoWeb — Panel Registry
// Cho phép đăng ký panel tùy chỉnh cho các block type "master"
// (table, clipboard, hotkey, dialog, http, ...)
//
// Kiến trúc:
//   - Mỗi panel là 1 module tự chứa (render + bind)
//   - Panel KHÔNG import designer.js (tránh circular dependency)
//   - Thay vào đó, designer truyền "context" object cho panel
//   - Context chứa: state, DOM helpers, designer actions, notify
//
// Cách dùng:
//   import { registerPanel, getPanel } from "./panelRegistry.js";
//   registerPanel("myaction", { render, bind });
//
//   // Trong designer:
//   const panel = getPanel(b.type);
//   if (panel) {
//     el.innerHTML = panel.render(b, ctx);
//     panel.bind(b, ctx);
//   }
//
// ⭐ v3.9
// ============================================================

/** @type {Map<string, { render: Function, bind: Function }>} */
const _panels = new Map();

/**
 * Đăng ký panel cho 1 block type.
 *
 * @param {string} type — block type (khớp key trong BLOCK_DEFS)
 * @param {{
 *   render: (b: object, ctx: object) => string,   // trả HTML string
 *   bind:   (b: object, ctx: object) => void      // gắn event listener
 * }} panel
 * @throws {Error} nếu type/panel không hợp lệ
 */
export function registerPanel(type, panel) {
  if (!type || typeof type !== "string") {
    throw new Error("registerPanel: type phải là string không rỗng");
  }
  if (!panel || typeof panel !== "object") {
    throw new Error(`registerPanel("${type}"): panel phải là object`);
  }
  if (typeof panel.render !== "function") {
    throw new Error(`registerPanel("${type}"): panel.render phải là function`);
  }
  if (typeof panel.bind !== "function") {
    throw new Error(`registerPanel("${type}"): panel.bind phải là function`);
  }
  if (_panels.has(type)) {
    console.warn(`[PAW][panelRegistry] Ghi đè panel "${type}"`);
  }
  _panels.set(type, panel);
}

/**
 * Lấy panel cho 1 block type (null nếu không có).
 */
export function getPanel(type) {
  return _panels.get(type) || null;
}

/**
 * Kiểm tra block type có panel đăng ký hay không.
 */
export function hasPanel(type) {
  return _panels.has(type);
}

/**
 * Liệt kê danh sách block type có panel (debug).
 */
export function listPanels() {
  return [..._panels.keys()];
}