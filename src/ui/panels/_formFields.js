// ============================================================
// PenAutoWeb — Form Fields Renderer (Simple Actions)
// ============================================================

import {
  BLOCK_DEFS,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// HELPERS
// ============================================================
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

// ============================================================
// PUBLIC: RENDER SIMPLE FORM
// ============================================================
/**
 * Render toàn bộ form cho 1 block đơn giản.
 *
 * Cấu trúc:
 *   [action fields] → [divider "Tùy chọn nâng cao"] → [advanced fields]
 *
 * @param {Object<string, any>} b   — block object (có .params + .type)
 * @param {Object<string, any>} ctx — panel context (không dùng ở đây nhưng giữ
 *                       cho API đồng nhất với master panel)
 * @returns {string}   — HTML string
 */
export function renderSimpleForm(b, ctx) {
  if (!b || !b.type) return "";

  const def = BLOCK_DEFS[b.type];
  if (!def) {
    return `<div style="padding:20px;color:var(--accent-amber);font-size:12px">
      ⚠ Không tìm thấy định nghĩa cho <b>${esc(b.type)}</b>.
    </div>`;
  }

  const actionFields = def.fields || [];
  const allFields = [...actionFields, ...ADVANCED_FIELDS];

  // Không có field nào → hiển thị thông báo
  if (allFields.length === 0) {
    return `<div style="padding:20px;color:var(--text-4);font-size:12px;text-align:center">
      Hành động <b>${esc(def.label || b.type)}</b> không có tùy chọn nào.
    </div>`;
  }

  return allFields.map((f, i) => {
    // Chèn divider "Tùy chọn nâng cao" ngay trước field advanced đầu tiên
    if (i === actionFields.length && actionFields.length > 0 && ADVANCED_FIELDS.length > 0) {
      return `<div class="pf-adv-divider">Tùy chọn nâng cao</div>` + renderField(b, f);
    }
    return renderField(b, f);
  }).join("");
}

// ============================================================
// PUBLIC: BIND FORM EVENTS
// ============================================================
/**
 * Gắn event listener cho form đã render bởi renderSimpleForm().
 *
 * Bind:
 *   - [data-fkey] input/select/checkbox/textarea → commit value
 *   - .pf-btn-file → mở file picker
 *
 * @param {HTMLElement} root — container DOM (thường là #pdFields)
 * @param {Object<string, any>} b         — block object
 * @param {Object<string, any>} ctx       — panel context, cần có:
 *   · renderTable()      — refresh step table sau khi commit
 *   · renderPanel()      — refresh panel (cho file picker)
 *   · openFilePicker(accept, callback)
 */
export function bindSimpleFormEvents(root, b, ctx) {
  if (!root || !b || !ctx) return;

  const def = BLOCK_DEFS[b.type];
  if (!def) return;

  const actionFields = def.fields || [];
  const allFields = [...actionFields, ...ADVANCED_FIELDS];

  // ─── 1. Bind [data-fkey] fields ────────────────────────────
  root.querySelectorAll("[data-fkey]").forEach(el => {
    const key = el.dataset.fkey;
    const f = allFields.find(x => x.key === key);
    if (!f) return;

    const commit = () => {
      let v;
      if (f.type === "checkbox") {
        v = el.checked;
      } else if (f.type === "number") {
        v = el.value === "" ? "" : Number(el.value);
      } else {
        v = el.value;
      }

      const cur = getNested(b.params, key);
      // Bỏ qua nếu không đổi (tránh re-render không cần thiết)
      if (cur === v) return;
      // Edge case: so sánh number NaN
      if (typeof cur === "number" && typeof v === "number" && Number.isNaN(cur) && Number.isNaN(v)) return;

      setNested(b.params, key, v);
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };

    if (f.type === "checkbox" || f.type === "select") {
      el.addEventListener("change", commit);
    } else {
      // text/number/textarea → commit on blur + Enter
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" && f.type !== "textarea") {
          ev.preventDefault();
          el.blur();
        }
      });
    }
  });

  // ─── 2. Bind file picker buttons ───────────────────────────
  root.querySelectorAll(".pf-btn-file").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const key = btn.dataset.fileKey;
      const accept = btn.dataset.fileAccept || "";
      if (!key) return;

      if (typeof ctx.openFilePicker !== "function") {
        console.warn("[PAW][formFields] ctx.openFilePicker không khả dụng");
        return;
      }

      ctx.openFilePicker(accept, (name) => {
        setNested(b.params, key, name);
        if (typeof ctx.renderPanel === "function") ctx.renderPanel();
        if (typeof ctx.renderTable === "function") ctx.renderTable();
      });
    });
  });
}

// ============================================================
// PRIVATE: RENDER 1 FIELD
// ============================================================
/**
 * Render 1 field row (label + tip + input + hint).
 * @private
 */
function renderField(b, f) {
  const val = getNested(b.params, f.key);
  const req = f.required ? `<span class="req">*</span>` : "";

  // Tooltip: ưu tiên example > hint
  const tipText = f.example ? esc(f.example) : (f.hint ? esc(f.hint) : "");
  const tip = tipText ? `<span class="pf-tip" data-tip="${tipText}">?</span>` : "";

  // Hint hiển thị dưới input (khác tooltip)
  const hint = f.hint ? `<div class="pf-hint">${esc(f.hint)}</div>` : "";

  const input = renderInputControl(f, val);
  // Một số field type trả về "" (VD: sheetUI) → bỏ qua hoàn toàn
  if (input === "") return "";

  const label = esc(f.label || f.key);
  return `<div class="pf">
    <div class="pf-label-row"><label>${label}</label>${req}${tip}</div>
    ${input}${hint}
  </div>`;
}

// ============================================================
// PRIVATE: RENDER INPUT CONTROL
// ============================================================
/**
 * Render input control theo `f.type`.
 * @private
 * @returns {string} HTML string, hoặc "" để bỏ qua field này
 */
function renderInputControl(f, val) {
  const keyAttr = `data-fkey="${esc(f.key)}"`;
  const placeholder = esc(f.placeholder || "");

  switch (f.type) {
    case "checkbox":
      return `<input type="checkbox" ${keyAttr} ${val ? "checked" : ""}>`;

    case "select": {
      const opts = (f.options || []).map(o => {
        const selected = String(val ?? "") === String(o) ? "selected" : "";
        return `<option value="${esc(o)}" ${selected}>${esc(o || "(trống)")}</option>`;
      }).join("");
      return `<select ${keyAttr}>${opts}</select>`;
    }

    case "number": {
      const stepAttr = f.step ? `step="${f.step}"` : "";
      const valueAttr = val != null && val !== "" ? `value="${esc(val)}"` : "";
      return `<input type="number" ${keyAttr} ${valueAttr} ${stepAttr} placeholder="${placeholder}">`;
    }

    case "file":
      return `<div class="pf-input-group">
        <input type="text" ${keyAttr} value="${esc(val ?? "")}" placeholder="${placeholder}">
        <button type="button" class="pf-btn-file" data-file-key="${esc(f.key)}" data-file-accept="${esc(f.fileAccept || "")}" title="Chọn file từ storage">📁</button>
      </div>`;

    case "textarea":
      return `<textarea ${keyAttr} rows="${f.rows || 3}" placeholder="${placeholder}">${esc(val ?? "")}</textarea>`;

    // Các field type dùng UI đặc biệt (không render qua đây)
    case "sheetUI":
    case "sheet":
    case "custom":
      return "";

    // Mặc định: text
    default:
      return `<input type="text" ${keyAttr} value="${esc(val ?? "")}" placeholder="${placeholder}">`;
  }
}