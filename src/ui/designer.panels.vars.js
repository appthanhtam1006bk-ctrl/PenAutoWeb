// ============================================================
// PenAutoWeb — Designer Panels · Vars tab
// ⭐ v3.20.1 (P4b refactor master) — tách từ designer.panels.js.
//   · Chỉ import từ designer.panels.ctx.js (không import chéo tab).
//   · Gọi chéo tab qua renderers.*?.() (populate ở import-time).
//   · designer.panels.js facade re-export → contract không đổi.
// ============================================================

import { $, analyzeVariables, esc, findBlock, findPath, inferVarType, removeBlock } from "./designer.core.js";
import { pushUndo, state } from "./designer.state.js";
import { BLOCK_DEFS } from "./blockDefs.js";
import { VARS_RENDER_THROTTLE_MS, hooks, registerRenderer, renderers } from "./designer.panels.ctx.js";
import { emojisToSvg } from "./designer.icons.js";


// ═══════════════════════════════════════════════════════════
// VARS TAB
// ═══════════════════════════════════════════════════════════
export function renderVarsTab() {
  const analysis = analyzeVariables();
  state._lastAnalysis = analysis;

  const statsEl = $("varsStats");
  if (statsEl) {
    statsEl.innerHTML = `
      <div class="vs-card"><div class="vs-num">${analysis.total}</div><div class="vs-lbl">Tổng biến</div></div>
      <div class="vs-card read"><div class="vs-num">${analysis.used}</div><div class="vs-lbl">Được dùng</div></div>
      <div class="vs-card unused"><div class="vs-num">${analysis.unused}</div><div class="vs-lbl">Chưa dùng</div></div>
      <div class="vs-card orphan"><div class="vs-num">${analysis.orphanCount}</div><div class="vs-lbl">Orphan</div></div>
      <div class="vs-card undefined"><div class="vs-num">${analysis.shadowed.length}</div><div class="vs-lbl">Shadowed</div></div>
      <div class="vs-card extract"><div class="vs-num">${analysis.extracted}</div><div class="vs-lbl">Extract</div></div>`;
  }

  renderVarsWarnings(analysis);

  const items = buildVarsItemsList(analysis);
  const filterKind = state.varsKindFilter;
  const filterState = state.varsStateFilter;
  const search = (state.varsSearch || "").toLowerCase();

  let filtered = items;
  if (filterKind !== "all") filtered = filtered.filter(it => it.kind === filterKind);
  if (filterState === "used") filtered = filtered.filter(it => it.used);
  if (filterState === "unused") filtered = filtered.filter(it => !it.used && !it.orphan);
  if (filterState === "orphan" || filterState === "undefined") filtered = filtered.filter(it => it.orphan);
  if (search) filtered = filtered.filter(it => it.name.toLowerCase().includes(search));

  filtered.sort((a, b) => {
    if (a.orphan !== b.orphan) return a.orphan ? -1 : 1;
    if (a.used !== b.used) return a.used ? 1 : -1;
    return a.name.localeCompare(b.name);
  });

  const list = $("varsList");
  if (!list) return;
  if (!filtered.length) {
    list.innerHTML = `<div class="vars-empty">${
      !items.length
        ? "Chưa có biến nào. Thêm step <b>Gán biến</b> hoặc <b>Trích xuất</b> để bắt đầu."
        : "Không có biến nào khớp bộ lọc."
    }</div>`;
    return;
  }
  list.innerHTML = emojisToSvg(filtered.map(it => renderVarItem(it, analysis)).join(""));

  list.querySelectorAll(".var-item").forEach(el => {
    const head = el.querySelector(".var-head");
    if (head) head.addEventListener("click", (e) => {
      if (e.target.closest(".vb-usage-chip") || e.target.closest(".vb-action-btn")) return;
      el.classList.toggle("expanded");
    });
  });
  list.querySelectorAll(".vb-usage-chip").forEach(chip => {
    chip.addEventListener("click", (e) => {
      e.stopPropagation();
      const bid = chip.dataset.blockId;
      if (bid) jumpToBlock(bid);
    });
  });
  list.querySelectorAll("[data-var-action]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const action = btn.dataset.varAction;
      const name = btn.dataset.varName;
      if (action === "jump") {
        const bid = btn.dataset.blockId;
        if (bid) jumpToBlock(bid);
      } else if (action === "rename") renameVariableDialog(name);
      else if (action === "copy") copyVarExpression(name);
      else if (action === "delete") deleteUnusedVar(name);
    });
  });
}


function buildVarsItemsList(analysis) {
  const items = [];
  for (const [name, info] of analysis.declared) {
    const runtimeVal = state.runtimeVars[name];
    items.push({
      name, kind: info.kind, scope: info.scope,
      type: inferVarType(name, info, runtimeVal),
      sourceBlockId: info.source.blockId,
      sourceSummary: info.source.summary,
      usedInBlocks: [...(analysis.usedInBlocks.get(name) || [])],
      used: analysis.usedSet.has(name),
      orphan: false, runtimeVal
    });
  }
  for (const orph of analysis.orphans) {
    const runtimeVal = state.runtimeVars[orph.name];
    items.push({
      name: orph.name, kind: "undefined", scope: "unknown",
      type: runtimeVal ? runtimeVal.type : "any",
      sourceBlockId: null, sourceSummary: "(chưa khai báo)",
      usedInBlocks: orph.blocks, used: true, orphan: true, runtimeVal
    });
  }
  return items;
}


function renderVarItem(it, analysis) {
  const kindLabel = { input:"INPUT", assign:"GÁN", extract:"EXTRACT", loop:"LOOP", error:"ERROR", undefined:"UNDEFINED" }[it.kind] || "?";
  const kindClass = { input:"k-input", assign:"k-assign", extract:"k-extract", loop:"k-loop", error:"k-error", undefined:"k-error" }[it.kind] || "k-assign";
  const scopeLabel = { local:"LOCAL", global:"GLOBAL", loop:"LOOP", catch:"CATCH", unknown:"?" }[it.scope] || "LOCAL";
  const scopeClass = "scope-" + (it.scope || "local");

  let itemClass = "used";
  if (it.orphan) itemClass = "orphan";
  else if (!it.used) itemClass = "unused";
  if (analysis.shadowed.some(s => s.name === it.name)) itemClass += " shadowed";

  const usageCount = it.usedInBlocks.length;
  const usageBadge = it.orphan
    ? `<span class="var-usage" style="background:#450a0a;color:#fecaca">UNDEFINED</span>`
    : it.used
      ? `<span class="var-usage">dùng ${usageCount}x</span>`
      : `<span class="var-usage" style="background:#422006;color:#fbbf24">chưa dùng</span>`;

  const liveBadge = (state.varsLiveMode && it.runtimeVal)
    ? `<span class="var-live-badge">LIVE</span>` : "";

  let rtValHtml;
  if (it.runtimeVal) {
    const v = it.runtimeVal.value;
    const disp = typeof v === "object" ? JSON.stringify(v) : String(v);
    rtValHtml = `<span class="vb-live-value">${esc(disp).slice(0, 200)}</span>`;
  } else {
    rtValHtml = `<span style="color:var(--text-4);font-style:italic">chưa chạy</span>`;
  }

  const usageChips = it.usedInBlocks.length
    ? it.usedInBlocks.map(bid => {
        const blk = findBlock(bid);
        const label = blk ? `b:${BLOCK_DEFS[blk.type]?.icon || ""}${blk.type}` : bid;
        return `<span class="vb-usage-chip" data-block-id="${esc(bid)}">${esc(label)}</span>`;
      }).join("")
    : `<span style="color:var(--text-4);font-style:italic;font-size:11px">(không có block nào dùng)</span>`;

  let actionsHtml = `<button class="vb-action-btn" data-var-action="copy" data-var-name="${esc(it.name)}">📋 Copy {{}}</button>`;
  if (it.sourceBlockId) {
    actionsHtml = `<button class="vb-action-btn primary" data-var-action="jump" data-var-name="${esc(it.name)}" data-block-id="${esc(it.sourceBlockId)}">→ Nguồn</button>` + actionsHtml;
  }
  if (!it.orphan) {
    actionsHtml += `<button class="vb-action-btn" data-var-action="rename" data-var-name="${esc(it.name)}">✏ Rename</button>`;
  }
  if (!it.used && !it.orphan && it.sourceBlockId) {
    actionsHtml += `<button class="vb-action-btn danger" data-var-action="delete" data-var-name="${esc(it.name)}">🗑 Xóa</button>`;
  }

  return emojisToSvg(`<div class="var-item ${itemClass}" data-var-name="${esc(it.name)}">
    <div class="var-head">
      <span class="var-kind ${kindClass}">${kindLabel}</span>
      <span class="var-name">{{ ${esc(it.name)} }}</span>
      ${usageBadge}
      <span class="var-scope-badge ${scopeClass}">${scopeLabel}</span>
      <span class="var-type">${esc(it.type)}</span>
      ${liveBadge}
      <span class="var-chev">▶</span>
    </div>
    <div class="var-body">
      <div class="vb-row"><span class="vb-lbl">Nguồn</span><span class="vb-val">${it.sourceSummary ? esc(it.sourceSummary) : "(không xác định)"}</span></div>
      <div class="vb-row"><span class="vb-lbl">Kiểu</span><span class="vb-val">${esc(it.type)}</span></div>
      <div class="vb-row"><span class="vb-lbl">Scope</span><span class="vb-val">${esc(it.scope)}</span></div>
      <div class="vb-row"><span class="vb-lbl">Cách dùng</span><span class="vb-val"><code>{{ ${esc(it.name)} }}</code></span></div>
      <div class="vb-row"><span class="vb-lbl">Giá trị chạy</span><span class="vb-val">${rtValHtml}</span></div>
      <div class="vb-row"><span class="vb-lbl">Dùng ở</span><span class="vb-val"><div class="vb-usage-chips">${usageChips}</div></span></div>
      <div class="vb-actions">${actionsHtml}</div>
    </div>
  </div>`);
}


function renderVarsWarnings(analysis) {
  const box = $("varsWarnings");
  if (!box) return;
  const warnItems = [];

  if (analysis.orphans.length) {
    const names = analysis.orphans.map(o => o.name);
    const blocks = new Set();
    analysis.orphans.forEach(o => o.blocks.forEach(b => blocks.add(b)));
    warnItems.push({
      sev: "error", icon: "✗",
      title: `${analysis.orphans.length} biến undefined — dùng nhưng chưa khai báo`,
      detail: names.slice(0, 5).map(n => `<code>${esc(n)}</code>`).join(", ") +
        (names.length > 5 ? ` +${names.length - 5}` : "") +
        (blocks.size ? `<br><span style="opacity:.7">Ở block: ${[...blocks].slice(0,3).join(", ")}${blocks.size > 3 ? "..." : ""}</span>` : ""),
      actions: analysis.orphans[0]?.blocks[0]
        ? [{ label: `→ Nhảy tới block`, variant: "primary", onClick: () => jumpToBlock(analysis.orphans[0].blocks[0]) }]
        : []
    });
  }

  if (analysis.shadowed.length) {
    const names = analysis.shadowed.map(s => s.name);
    warnItems.push({
      sev: "warn", icon: "⚠",
      title: `${analysis.shadowed.length} biến bị shadow (local trùng tên global)`,
      detail: names.slice(0, 5).map(n => `<code>${esc(n)}</code>`).join(", ")
    });
  }

  const unusedNames = [];
  for (const [name, info] of analysis.declared) {
    if (!analysis.usedSet.has(name) && info.kind !== "input") unusedNames.push(name);
  }
  if (unusedNames.length) {
    warnItems.push({
      sev: "warn", icon: "⚠",
      title: `${unusedNames.length} biến chưa dùng`,
      detail: unusedNames.slice(0, 5).map(n => `<code>${esc(n)}</code>`).join(", ") +
        (unusedNames.length > 5 ? ` +${unusedNames.length - 5}` : ""),
      actions: [{ label: `🧹 Xóa tất cả biến chưa dùng`, variant: "danger", onClick: () => bulkDeleteUnused(unusedNames) }]
    });
  }

  if (!warnItems.length) { box.hidden = true; box.innerHTML = ""; return; }
  box.hidden = false;
  box.innerHTML = emojisToSvg(warnItems.map(w => `
    <div class="vars-warn-item sev-${w.sev}">
      <span class="vw-icon">${w.icon}</span>
      <div class="vars-warn-body">
        <div class="vars-warn-title">${esc(w.title)}</div>
        <div class="vars-warn-detail">${w.detail}</div>
        ${w.actions?.length ? `<div class="vars-warn-actions">${w.actions.map((a, i) =>
          `<button class="vars-warn-btn ${a.variant || ""}" data-warn-idx="${i}">${esc(a.label)}</button>`
        ).join("")}</div>` : ""}
      </div>
    </div>`).join(""));

  box.querySelectorAll("[data-warn-idx]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.warnIdx, 10);
      const wEl = btn.closest(".vars-warn-item");
      if (!wEl) return;
      const all = [...box.querySelectorAll(".vars-warn-item")];
      const wIdx = all.indexOf(wEl);
      if (wIdx < 0 || !warnItems[wIdx]) return;
      const action = warnItems[wIdx].actions?.[idx];
      if (action?.onClick) action.onClick();
    });
  });
}


export function jumpToBlock(blockId) {
  const b = findBlock(blockId);
  if (!b) {
    hooks.toastWarn?.("Không tìm thấy block", blockId);
    return;
  }
  const info = findPath(blockId);
  if (info?.chain) {
    for (const link of info.chain) state.collapsed.delete(link.block.id);
  }
  state.selectedIds.clear();
  state.selectedIds.add(blockId);
  state.selectedId = blockId;
  state.anchorId = blockId;
  state.selectedBranchPath = null;
  hooks.renderTable?.();
  const row = document.querySelector(`.step-row[data-id="${blockId}"][data-kind="block"]`);
  if (row) row.scrollIntoView({ block: "center", behavior: "smooth" });
  const detailBtn = document.querySelector('.panel-tabs button[data-ptab="detail"]');
  if (detailBtn && !detailBtn.classList.contains("active")) detailBtn.click();
  else renderers.renderPanel?.();
}


async function copyVarExpression(name) {
  try {
    await navigator.clipboard.writeText(`{{ ${name} }}`);
    hooks.toastOk?.("Đã copy", `{{ ${name} }}`);
  } catch (e) { hooks.toastWarn?.("Copy lỗi", e.message); }
}


function renameVariableDialog(oldName) {
  const newName = prompt(`Đổi tên biến "${oldName}" thành:\n\n(Sẽ cập nhật tất cả reference)`, oldName);
  if (!newName || newName === oldName) return;
  if (!/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(newName)) {
    hooks.toastErr?.("Tên không hợp lệ", "Chỉ dùng chữ, số, _, $");
    return;
  }
  pushUndo();
  let count = 0;

  const re = oldName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const reG = new RegExp(`\\b${re}\\b`, "g");

  const replaceInString = (str) => {
    if (typeof str !== "string") return str;
    return str.replace(/\{\{([\s\S]+?)\}\}/g, (full, expr) => {
      if (!reG.test(expr)) return full;
      count++;
      return `{{ ${expr.replace(reG, newName)} }}`;
    });
  };

  const walkParams = (params) => {
    for (const k of Object.keys(params || {})) {
      const v = params[k];
      if (typeof v === "string") params[k] = replaceInString(v);
      else if (Array.isArray(v)) {
        v.forEach((x, i) => {
          if (typeof x === "string") v[i] = replaceInString(x);
          else if (x && typeof x === "object") walkParams(x);
        });
      } else if (v && typeof v === "object") walkParams(v);
    }
  };

  const walkBlocks = (arr) => {
    for (const b of arr) {
      if (b.type === "set" && b.params.var === oldName) { b.params.var = newName; count++; }
      if (b.type === "set" && Array.isArray(b.params.assignments)) {
        for (const a of b.params.assignments) if (a?.var === oldName) { a.var = newName; count++; }
      }
      if (b.type === "math" && b.params.var === oldName) { b.params.var = newName; count++; }

      if (b.type === "extract" && b.params.as === oldName) { b.params.as = newName; count++; }
      if (b.type === "table" && b.params.as === oldName) { b.params.as = newName; count++; }
      if (b.type === "wait" && b.params.as === oldName) { b.params.as = newName; count++; }
      if (b.type === "wait" && b.params.asLabel === oldName) { b.params.asLabel = newName; count++; }
      if (b.type === "waitAny" && b.params.as === oldName) { b.params.as = newName; count++; }
      if (b.type === "waitAny" && b.params.asLabel === oldName) { b.params.asLabel = newName; count++; }

      if (b.type === "screenshot") {
        const mode = b.params.mode || "viewport";
        if (mode === "viewport" && b.params.viewport?.as === oldName) { b.params.viewport.as = newName; count++; }
        if (mode === "fullpage" && b.params.fullpage?.as === oldName) { b.params.fullpage.as = newName; count++; }
        if (mode === "element" && b.params.element?.as === oldName) { b.params.element.as = newName; count++; }
        if (mode === "region" && b.params.region?.as === oldName) { b.params.region.as = newName; count++; }
        if (mode === "sequence") {
          const items = Array.isArray(b.params.sequence?.items) ? b.params.sequence.items : [];
          for (const it of items) if (it?.as === oldName) { it.as = newName; count++; }
        }
      }

      if (b.type === "dialog") {
        if (b.params.as === oldName) { b.params.as = newName; count++; }
        if (b.params.asAction === oldName) { b.params.asAction = newName; count++; }
      }

      if (b.type === "forEach") {
        const mode = b.params.mode || "array";
        if (mode === "array") {
          if (b.params.array?.as === oldName) { b.params.array.as = newName; count++; }
          if (b.params.array?.indexAs === oldName) { b.params.array.indexAs = newName; count++; }
        } else if (mode === "object") {
          if (b.params.object?.keyAs === oldName) { b.params.object.keyAs = newName; count++; }
          if (b.params.object?.valueAs === oldName) { b.params.object.valueAs = newName; count++; }
        } else if (mode === "range") {
          if (b.params.range?.as === oldName) { b.params.range.as = newName; count++; }
        } else if (mode === "times") {
          if (b.params.times?.as === oldName) { b.params.times.as = newName; count++; }
        }
      }

      if (b.type === "call") {
        const mode = b.params.mode || "simple";
        if (mode === "output" && b.params.output?.as === oldName) { b.params.output.as = newName; count++; }
        if (mode === "chain" && Array.isArray(b.params.chain?.steps)) {
          for (const st of b.params.chain.steps) if (st?.as === oldName) { st.as = newName; count++; }
        }
        if (mode === "parallel" && b.params.parallel?.as === oldName) { b.params.parallel.as = newName; count++; }
      }

      if (b.type === "try") {
        if (b.params.simple?.catchAs === oldName) { b.params.simple.catchAs = newName; count++; }
        if (b.params.withFinally?.catchAs === oldName) { b.params.withFinally.catchAs = newName; count++; }
        if (b.params.retryCatch?.catchAs === oldName) { b.params.retryCatch.catchAs = newName; count++; }
        if (Array.isArray(b.params.multiCatch?.catchers)) {
          for (const c of b.params.multiCatch.catchers) if (c?.as === oldName) { c.as = newName; count++; }
        }
        if (b.params.catch?.as === oldName) { b.params.catch.as = newName; count++; }
      }

      if (b.type === "table" && Array.isArray(b.params.readBindings)) {
        for (const rb of b.params.readBindings) if (rb.as === oldName) { rb.as = newName; count++; }
      }

      walkParams(b.params);
      if (b.containers) for (const cp of Object.keys(b.containers)) walkBlocks(b.containers[cp]);
    }
  };
  walkBlocks(state.blocks);

  if (state.meta.inputs && Object.prototype.hasOwnProperty.call(state.meta.inputs, oldName)) {
    state.meta.inputs[newName] = state.meta.inputs[oldName];
    delete state.meta.inputs[oldName];
    count++;
  }
  if (state.runtimeVars[oldName]) {
    state.runtimeVars[newName] = state.runtimeVars[oldName];
    delete state.runtimeVars[oldName];
  }

  hooks.renderTable?.();
  renderVarsTab();
  renderers.renderConfigTab?.();
  hooks.toastOk?.("Đã đổi tên", `${oldName} → ${newName} (${count} reference)`);
  hooks.setMasterStatus?.("ok", `Đổi tên ${oldName} → ${newName}`);
}


function deleteUnusedVar(name) {
  const analysis = state._lastAnalysis || analyzeVariables();
  const info = analysis.declared.get(name);
  if (!info?.source.blockId) {
    hooks.toastWarn?.("Không thể xóa", "Biến này không có block nguồn cụ thể");
    return;
  }
  if (analysis.usedSet.has(name)) {
    hooks.toastWarn?.("Biến đang được dùng", "Không nên xóa");
    return;
  }
  if (!confirm(`Xóa block khai báo biến "${name}"?\n\nBlock: ${info.source.blockId}`)) return;
  pushUndo();
  removeBlock(info.source.blockId);
  hooks.renderTable?.();
  renderVarsTab();
  renderers.renderConfigTab?.();
  hooks.toastOk?.("Đã xóa", `Block khai báo biến "${name}"`);
}


function bulkDeleteUnused(names) {
  if (!names?.length) return;
  if (!confirm(`Xóa ${names.length} biến chưa dùng?\n\nSẽ xóa các block set/math/extract tương ứng.`)) return;
  const analysis = state._lastAnalysis || analyzeVariables();
  pushUndo();
  let deleted = 0;
  for (const name of names) {
    const info = analysis.declared.get(name);
    if (info?.source.blockId) {
      const removed = removeBlock(info.source.blockId);
      if (removed) deleted++;
    }
  }
  hooks.renderTable?.();
  renderVarsTab();
  renderers.renderConfigTab?.();
  hooks.toastOk?.("Đã xóa", `${deleted} block khai báo biến chưa dùng`);
  hooks.setMasterStatus?.("ok", `Xóa ${deleted} biến chưa dùng`);
}


async function exportVarsSnapshot() {
  const analysis = state._lastAnalysis || analyzeVariables();
  const snapshot = {
    exportedAt: new Date().toISOString(),
    scenarioId: state.meta.id,
    summary: {
      total: analysis.total, used: analysis.used,
      unused: analysis.unused, extracted: analysis.extracted,
      orphans: analysis.orphanCount, shadowed: analysis.shadowed.length
    },
    declared: {}, orphans: analysis.orphans,
    shadowed: analysis.shadowed, runtime: state.runtimeVars
  };
  for (const [name, info] of analysis.declared) {
    snapshot.declared[name] = {
      kind: info.kind, type: info.type, scope: info.scope,
      source: info.source,
      usedInBlocks: [...(analysis.usedInBlocks.get(name) || [])],
      used: analysis.usedSet.has(name),
      runtimeVal: state.runtimeVars[name] || null
    };
  }
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `vars-${state.meta.id || "scenario"}-${Date.now()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  hooks.toastOk?.("Đã export vars", a.download);
}


export function toggleLiveMode(enabled) {
  state.varsLiveMode = !!enabled;
  const hint = $("varsLiveHint");
  if (hint) hint.textContent = state.varsLiveMode
    ? "Đang nhận giá trị runtime realtime"
    : "Bật để nhận giá trị runtime realtime";
  if (state.varsLiveMode) hooks.toastInfo?.("Live mode: BẬT", "Giá trị runtime sẽ tự cập nhật khi flow chạy");
  else hooks.toastInfo?.("Live mode: TẮT", "");
  renderVarsTab();
}


// ⭐ Runtime var tracking cho event pipeline
export function updateRuntimeVarFromEvent(e) {
  if (!state.varsLiveMode) return;
  if (!e || e.type !== "step.end" || !e.step) return;
  const step = e.step;
  const result = e.result;

  const setVar = (name, val, blockId) => {
    if (!name) return;
    state.runtimeVars[name] = {
      value: val,
      type: typeof val === "object"
        ? (Array.isArray(val) ? "array" : (val === null ? "null" : "object"))
        : typeof val,
      ts: Date.now(),
      blockId: blockId || step.__blockId || null
    };
  };

  if (step.type === "set" && step.mode === "multi") {
    if (result && typeof result === "object" && !Array.isArray(result)) {
      for (const [name, val] of Object.entries(result)) setVar(name, val);
    }
  } else {
    let varName = null;
    if (step.type === "set" && step.var) varName = step.var;
    else if (step.type === "math" && step.var) varName = step.var;
    else if (step.type === "extract" && step.as) varName = step.as;
    else if (step.type === "table" && step.as) varName = step.as;
    else if (step.type === "wait" && step.mode === "any" && step.as) varName = step.as;
    else if (step.type === "waitAny" && step.as) varName = step.as;
    else if (step.type === "screenshot") {
      const mode = step.mode || "viewport";
      if (mode === "viewport" && step.viewport?.as) varName = step.viewport.as;
      else if (mode === "fullpage" && step.fullpage?.as) varName = step.fullpage.as;
      else if (mode === "element" && step.element?.as) varName = step.element.as;
      else if (mode === "region" && step.region?.as) varName = step.region.as;
      else if (mode === "sequence" && result && typeof result === "object") {
        for (const [asName, val] of Object.entries(result)) setVar(asName, val);
        varName = null;
      }
    } else if (step.type === "dialog") {
      const mode = step.mode || "alert";
      const asName = step.as || "dialogResult";
      const asActionName = step.asAction || "dialogAction";
      setVar(asName, result);
      if (mode === "custom") {
        const actionId = (result && typeof result === "object" && result.button != null) ? result.button : null;
        setVar(asActionName, actionId);
      }
      varName = null;
    } else if (step.type === "call") {
      const mode = step.mode || "simple";
      if (mode === "output" && step.output?.as) varName = step.output.as;
      else if (mode === "parallel" && step.parallel?.as) varName = step.parallel.as;
    }
    if (varName) setVar(varName, result);
  }

  if (state.activePanelTab === "vars") {
    if (state._varsRenderTimer) clearTimeout(state._varsRenderTimer);
    state._varsRenderTimer = setTimeout(() => {
      renderVarsTab();
      state._varsRenderTimer = null;
    }, VARS_RENDER_THROTTLE_MS);
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// NOTE: fmtRelativeTime/fmtDateTime đã chuyển sang designer.panels.config.js
// (chỉ config dùng — renderMetadata). Xem đó để sửa format thời gian.
// ═══════════════════════════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════
// BIND VARS TOOLBAR
// ═══════════════════════════════════════════════════════════
export function bindVarsToolbar() {
  const s = $("varsSearch");
  if (s && !s._pawBound) {
    s._pawBound = true;
    s.addEventListener("input", () => { state.varsSearch = s.value; renderVarsTab(); });
  }
  const kf = $("varsKindFilter");
  if (kf && !kf._pawBound) {
    kf._pawBound = true;
    kf.addEventListener("change", () => { state.varsKindFilter = kf.value; renderVarsTab(); });
  }
  const sf = $("varsStateFilter");
  if (sf && !sf._pawBound) {
    sf._pawBound = true;
    sf.addEventListener("change", () => { state.varsStateFilter = sf.value; renderVarsTab(); });
  }
  const rf = $("varsRefresh");
  if (rf && !rf._pawBound) {
    rf._pawBound = true;
    rf.addEventListener("click", () => {
      renderVarsTab();
      hooks.toastInfo?.("Đã làm mới", "Phân tích lại biến");
    });
  }
  const ex = $("varsExport");
  if (ex && !ex._pawBound) {
    ex._pawBound = true;
    ex.addEventListener("click", () => exportVarsSnapshot());
  }
  const live = $("varsLiveMode");
  if (live && !live._pawBound) {
    live._pawBound = true;
    live.addEventListener("change", (e) => toggleLiveMode(e.target.checked));
  }
}

registerRenderer("jumpToBlock", jumpToBlock);
registerRenderer("bulkDeleteUnused", bulkDeleteUnused);
