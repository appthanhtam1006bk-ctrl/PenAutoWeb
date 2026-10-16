// ============================================================
// PenAutoWeb Sheet IDE — Hooks registry (v3.20.3 · P2)
// ------------------------------------------------------------
// Lớp render (sheet.render.js) cần gọi ngược vào các feature module
// (tabs/formula-bar/status/undo/...). Thay vì import chéo (tạo vòng),
// render gọi qua H.<fn>?.() và sheet.js gán H.<fn> = <fn> trước INIT.
// Không circular, call-site trong feature module KHÔNG đổi.
// ============================================================

export const H = {};
