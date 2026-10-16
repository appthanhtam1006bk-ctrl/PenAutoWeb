// ============================================================
// PenAutoWeb — Form Panel Factory
// ============================================================

import {
  renderSimpleForm,
  bindSimpleFormEvents
} from "./_formFields.js";

// ============================================================
// PUBLIC: MAKE FORM PANEL
// ============================================================
/**
 * Tạo panel object cho 1 action đơn giản.
 *
 * Panel object có API:
 *   - render(b, ctx) → HTML string
 *   - bind(b, ctx)   → gắn event listener
 *
 * Cách dùng:
 *   import { makeFormPanel } from "./_formPanel.js";
 *   registerPanel("navigate", makeFormPanel("navigate"));
 *
 * @param {string} type — block type (khớp key trong BLOCK_DEFS)
 * @returns {{ render: (b: object, ctx: object) => string,
 *             bind:   (b: object, ctx: object) => void }}
 */
export function makeFormPanel(type) {
  if (!type || typeof type !== "string") {
    throw new Error("makeFormPanel: type phải là string không rỗng");
  }

  return {
    /**
     * Render form HTML.
     * @param {Object<string, any>} b   — block object
     * @param {Object<string, any>} ctx — panel context
     * @returns {string}
     */
    render(b, ctx) {
      return renderSimpleForm(b, ctx);
    },

    /**
     * Bind events sau khi HTML đã vào DOM.
     * Tự tìm root container `#pdFields` để bind.
     * @param {Object<string, any>} b   — block object
     * @param {Object<string, any>} ctx — panel context
     */
    bind(b, ctx) {
      const root = document.getElementById("pdFields");
      if (!root) {
        console.warn(`[PAW][formPanel:${type}] Không tìm thấy #pdFields để bind`);
        return;
      }
      bindSimpleFormEvents(root, b, ctx);
    }
  };
}