// ============================================================
// PenAutoWeb — Designer Panels · Detail tab
// ⭐ v3.20.1 (P4b refactor master) — tách từ designer.panels.js.
//   · Chỉ import từ designer.panels.ctx.js (không import chéo tab).
//   · Gọi chéo tab qua renderers.*?.() (populate ở import-time).
//   · designer.panels.js facade re-export → contract không đổi.
// ============================================================

import { state } from "./designer.state.js";
import { $, esc, findBlock } from "./designer.core.js";
import { BLOCK_DEFS } from "./blockDefs.js";
import { blockIcon, emojisToSvg } from "./designer.icons.js";
import { getPanel } from "./panelRegistry.js";
import { getPanelCtx, hooks, registerRenderer } from "./designer.panels.ctx.js";


// ═══════════════════════════════════════════════════════════
// DETAIL TAB
// ═══════════════════════════════════════════════════════════
export function renderPanel() {
  const b = state.selectedId ? findBlock(state.selectedId) : null;
  if (!b) {
    const em = $("pdEmpty"); if (em) em.hidden = false;
    const bd = $("pdBody"); if (bd) bd.hidden = true;
    return;
  }
  const def = BLOCK_DEFS[b.type];
  const em = $("pdEmpty"); if (em) em.hidden = true;
  const bd = $("pdBody"); if (bd) bd.hidden = false;
  const iconEl = $("pdIcon"); if (iconEl) iconEl.innerHTML = blockIcon(b.type);
  const lblEl = $("pdLabel"); if (lblEl) lblEl.textContent = def?.label || b.type;
  const idEl = $("pdId"); if (idEl) idEl.textContent = b.id;

  const fieldsEl = $("pdFields");
  const noteEl = $("pdNote");
  if (!fieldsEl) return;

  const panel = getPanel(b.type);
  if (!panel) {
    fieldsEl.innerHTML = emojisToSvg(`<div style="padding:20px;color:var(--accent-amber);font-size:12px;line-height:1.6">
      ⚠ Không tìm thấy panel cho <b>${esc(b.type)}</b>.<br>
      Panel này chưa được đăng ký trong <code>panels/index.js</code>.
    </div>`);
    if (noteEl) noteEl.value = b.note || "";
    return;
  }

  const ctx = getPanelCtx();
  try {
    fieldsEl.innerHTML = emojisToSvg(panel.render(b, ctx));
    panel.bind(b, ctx);
    if (noteEl) noteEl.value = b.note || "";
  } catch (err) {
    console.error(`[PAW][panel:${b.type}] render/bind lỗi:`, err);
    fieldsEl.innerHTML = emojisToSvg(`<div style="padding:20px;color:var(--accent-red);font-size:12px">
      ⚠ Panel "${esc(b.type)}" lỗi: ${esc(err.message)}
    </div>`);
  }
}


export function bindDetailNote() {
  const noteEl = $("pdNote");
  if (!noteEl || noteEl._pawBound) return;
  noteEl._pawBound = true;
  noteEl.addEventListener("blur", () => {
    const b = state.selectedId ? findBlock(state.selectedId) : null;
    if (!b) return;
    const v = noteEl.value;
    if (b.note === v) return;
    b.note = v;
    hooks.renderTable?.();
    hooks.setMasterStatus?.("info", "Đã cập nhật ghi chú");
  });
}


// ═══════════════════════════════════════════════════════════
// UX BADGE — tab Chi tiết
// ═══════════════════════════════════════════════════════════
export function updateDetailTabBadge() {
  const btn = document.querySelector('.panel-tabs button[data-ptab="detail"]');
  if (!btn) return;
  let badge = btn.querySelector(".tab-badge-dot");
  if (state.hasPendingPreview) {
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "tab-badge-dot";
      badge.textContent = "•";
      badge.style.cssText = `display:inline-block;width:8px;height:8px;margin-left:4px;
        background:#fbbf24;border-radius:50%;vertical-align:middle;
        box-shadow:0 0 6px rgba(251,191,36,.8);
        animation:pawBadgePulse 1.5s ease-in-out infinite;`;
      btn.appendChild(badge);
      if (!document.getElementById("pawBadgeStyle")) {
        const s = document.createElement("style");
        s.id = "pawBadgeStyle";
        s.textContent = `@keyframes pawBadgePulse{0%,100%{opacity:1}50%{opacity:.35}}`;
        document.head.appendChild(s);
      }
    }
  } else {
    if (badge) badge.remove();
  }
}

registerRenderer("renderPanel", renderPanel);
