// ============================================================
// PenAutoWeb — Designer Panels (facade)
// ⭐ v3.20.1 (P4b refactor master): bodies tách sang
//   designer.panels.ctx.js / .detail.js / .vars.js / .config.js.
//   File này chỉ re-export → mọi importer (designer.js) không đổi.
// ============================================================

import "./panels/index.js";   // ⭐ CRITICAL: side-effect register 27 master panel
export * from "./designer.panels.ctx.js";
export * from "./designer.panels.detail.js";
export * from "./designer.panels.vars.js";
export * from "./designer.panels.config.js";
