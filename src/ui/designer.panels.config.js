// ============================================================
// PenAutoWeb — Designer Panels · Config tab
// ⭐ v3.20.1 (P4b refactor master) — tách từ designer.panels.js.
//   · Chỉ import từ designer.panels.ctx.js (không import chéo tab).
//   · Gọi chéo tab qua renderers.*?.() (populate ở import-time).
//   · designer.panels.js facade re-export → contract không đổi.
// ============================================================

import { state } from "./designer.state.js";
import { $, analyzeVariables, esc, send } from "./designer.core.js";
import { hooks, registerRenderer, renderers } from "./designer.panels.ctx.js";
import { emojisToSvg } from "./designer.icons.js";
import { BLOCK_DEFS } from "./blockDefs.js";
import { validateScenario } from "../core/ir/schema.js";
import { fmtBytes } from "./workbookHelpers.js";
import { MSG } from "../shared/constants.js";


// ═══════════════════════════════════════════════════════════
// CONFIG TAB
// ═══════════════════════════════════════════════════════════
export function renderConfigTab() {
  syncMetaUI();
  renderCfgStats();
  renderMetadata();
  if (state.healthResult) renderHealthList(state.healthResult);
  else runHealthCheck();
}


function syncMetaUI() {
  const setVal = (id, v) => { const el = $(id); if (el) el.value = v ?? ""; };
  setVal("metaId", state.meta.id || "");
  setVal("metaName", state.meta.name || "");
  setVal("metaVer", state.meta.version || "1.0.0");
  setVal("metaDesc", state.meta.description || "");
  setVal("metaAuthor", state.meta.author || "");
  renderTags();
  renderInputsTable();
  renderInputsPreview();
  updateMetaInputsStatus();
  validateMetaId();
  validateMetaVer();
}


function renderTags() {
  const wrap = $("metaTagsChips");
  if (!wrap) return;
  const tags = Array.isArray(state.meta.tags) ? state.meta.tags : [];
  wrap.innerHTML = emojisToSvg(tags.map((t, i) => `
    <span class="cfg-tag-chip">
      <span>${esc(t)}</span>
      <span class="cfg-tag-x" data-tag-idx="${i}" title="Xóa tag">✕</span>
    </span>`).join(""));
  wrap.querySelectorAll(".cfg-tag-x").forEach(x => {
    x.addEventListener("click", (e) => {
      e.stopPropagation();
      state.meta.tags.splice(parseInt(x.dataset.tagIdx, 10), 1);
      renderTags();
    });
  });
}


function addTag(value) {
  const t = String(value || "").trim();
  if (!t) return;
  if (!state.meta.tags) state.meta.tags = [];
  if (state.meta.tags.includes(t)) return;
  if (t.length > 50) return;
  state.meta.tags.push(t);
  renderTags();
}


function validateMetaId() {
  const el = $("metaId"), status = $("metaIdStatus");
  if (!el || !status) return;
  const v = (el.value || "").trim();
  if (!v) { status.innerHTML = emojisToSvg("⚠ ID không được trống"); status.className = "cfg-hint warn"; return; }
  if (!/^[a-zA-Z_][a-zA-Z0-9_.\-]*$/.test(v)) {
    status.innerHTML = emojisToSvg("✗ ID chỉ dùng chữ, số, _, -, . (bắt đầu bằng chữ hoặc _)");
    status.className = "cfg-hint err"; return;
  }
  if (/\s/.test(v)) {
    status.innerHTML = emojisToSvg("✗ ID không được chứa khoảng trắng"); status.className = "cfg-hint err"; return;
  }
  status.innerHTML = emojisToSvg("✓ ID hợp lệ");
  status.className = "cfg-hint ok";
}


function validateMetaVer() {
  const el = $("metaVer"), status = $("metaVerStatus");
  if (!el || !status) return;
  const v = (el.value || "").trim();
  if (!v) { status.innerHTML = emojisToSvg("⚠ Version không được trống"); status.className = "cfg-hint warn"; return; }
  if (!/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(v)) {
    status.innerHTML = emojisToSvg("⚠ Không phải semver (x.y.z) — vẫn hợp lệ nhưng nên theo chuẩn");
    status.className = "cfg-hint warn"; return;
  }
  status.innerHTML = emojisToSvg("✓ Semantic version hợp lệ");
  status.className = "cfg-hint ok";
}


function renderInputsTable() {
  const wrap = $("inputsTableWrap");
  if (!wrap) return;
  const inputs = state.meta.inputs || {};
  const entries = Object.entries(inputs);
  const cntEl = $("inputsCount"); if (cntEl) cntEl.textContent = entries.length;

  if (!entries.length) {
    wrap.innerHTML = `<div class="cfg-inputs-empty">Chưa có input nào. Bấm "+ Thêm input" để bắt đầu.</div>`;
    return;
  }

  const rows = entries.map(([name, val]) => {
    const t = typeof val;
    const typeOpts = ["string","number","boolean","array","object"].map(k =>
      `<option value="${k}" ${t === k ? "selected" : ""}>${k}</option>`).join("");
    const defVal = t === "object" ? JSON.stringify(val) : String(val ?? "");
    return `<tr data-input-name="${esc(name)}">
      <td><input class="cfg-input-name" type="text" value="${esc(name)}" placeholder="tên_biến"></td>
      <td><select class="cfg-input-type">${typeOpts}</select></td>
      <td><input class="cfg-input-default" type="text" value="${esc(defVal)}" placeholder="giá trị mặc định"></td>
      <td><button class="cfg-input-del" title="Xóa input">🗑</button></td>
    </tr>`;
  }).join("");

  wrap.innerHTML = emojisToSvg(`<table class="cfg-inputs-table">
    <thead><tr><th>Tên</th><th>Kiểu</th><th>Mặc định</th><th></th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`);

  wrap.querySelectorAll("tr[data-input-name]").forEach(tr => {
    const oldName = tr.dataset.inputName;
    const nameInput = tr.querySelector(".cfg-input-name");
    const typeSelect = tr.querySelector(".cfg-input-type");
    const defaultInput = tr.querySelector(".cfg-input-default");
    const delBtn = tr.querySelector(".cfg-input-del");

    nameInput.addEventListener("blur", () => {
      const newName = nameInput.value.trim();
      if (!newName || newName === oldName) return;
      if (!/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(newName)) {
        hooks.toastWarn?.("Tên input không hợp lệ", "Chỉ dùng chữ, số, _, $");
        nameInput.value = oldName; return;
      }
      if (Object.prototype.hasOwnProperty.call(state.meta.inputs, newName)) {
        hooks.toastWarn?.("Tên đã tồn tại", newName);
        nameInput.value = oldName; return;
      }
      state.meta.inputs[newName] = state.meta.inputs[oldName];
      delete state.meta.inputs[oldName];
      tr.dataset.inputName = newName;
      renderInputsTable(); renderInputsPreview();
    });

    typeSelect.addEventListener("change", () => {
      const newType = typeSelect.value;
      const curVal = state.meta.inputs[oldName];
      let newVal;
      if (newType === "string") newVal = String(curVal ?? "");
      else if (newType === "number") newVal = Number(curVal) || 0;
      else if (newType === "boolean") newVal = !!curVal;
      else if (newType === "array") newVal = Array.isArray(curVal) ? curVal : [];
      else if (newType === "object") newVal = (curVal && typeof curVal === "object" && !Array.isArray(curVal)) ? curVal : {};
      state.meta.inputs[oldName] = newVal;
      renderInputsTable(); renderInputsPreview();
    });

    defaultInput.addEventListener("blur", () => {
      const raw = defaultInput.value;
      const t = typeSelect.value;
      let parsed = raw;
      try {
        if (t === "number") parsed = Number(raw) || 0;
        else if (t === "boolean") parsed = raw === "true" || raw === "TRUE";
        else if (t === "array" || t === "object") parsed = JSON.parse(raw);
      } catch {}
      state.meta.inputs[oldName] = parsed;
      renderInputsPreview();
    });

    delBtn.addEventListener("click", () => {
      if (!confirm(`Xóa input "${oldName}"?`)) return;
      delete state.meta.inputs[oldName];
      renderInputsTable(); renderInputsPreview();
    });
  });
}


function renderInputsPreview() {
  const el = $("inputsPreview");
  if (!el) return;
  const inputs = state.meta.inputs || {};
  if (!Object.keys(inputs).length) { el.textContent = "{}"; return; }
  el.textContent = JSON.stringify(inputs, null, 2);
}


function updateMetaInputsStatus() {
  const el = $("metaInputsStatus");
  if (!el) return;
  const raw = ($("metaInputs")?.value || "").trim();
  if (!raw) { el.textContent = "Để trống = {}"; el.className = "cfg-hint"; return; }
  try {
    const o = JSON.parse(raw);
    if (typeof o !== "object" || Array.isArray(o)) throw new Error("phải là object");
    const keys = Object.keys(o);
    el.textContent = `✓ Hợp lệ — ${keys.length} input${keys.length ? ": " + keys.join(", ") : ""}`;
    el.className = "cfg-hint ok";
  } catch (e) {
    el.textContent = "✗ JSON lỗi: " + e.message;
    el.className = "cfg-hint err";
  }
}


export function toggleInputsJsonView() {
  const jsonWrap = $("inputsJsonWrap");
  const tableWrap = $("inputsTableWrap");
  const preview = $("inputsPreview");
  const btn = $("cfgEditInputsJson");
  if (!jsonWrap || !tableWrap || !preview || !btn) return;

  if (state.inputsViewMode === "form") {
    state.inputsViewMode = "json";
    jsonWrap.hidden = false;
    tableWrap.style.display = "none";
    preview.style.display = "none";
    btn.innerHTML = emojisToSvg("📋 View Form");
    const metaInputs = $("metaInputs");
    if (metaInputs) metaInputs.value = JSON.stringify(state.meta.inputs || {}, null, 2);
    updateMetaInputsStatus();
  } else {
    try {
      const raw = $("metaInputs")?.value || "{}";
      const parsed = JSON.parse(raw);
      if (typeof parsed === "object" && !Array.isArray(parsed)) state.meta.inputs = parsed;
    } catch {
      hooks.toastWarn?.("JSON không hợp lệ", "Không thể chuyển sang Form view");
      return;
    }
    state.inputsViewMode = "form";
    jsonWrap.hidden = true;
    tableWrap.style.display = "";
    preview.style.display = "";
    btn.textContent = "{ } Edit JSON";
    renderInputsTable(); renderInputsPreview();
  }
}


function renderCfgStats() {
  const stats = {
    total: 0, enabled: 0, depth: 1, extracts: 0, logs: 0,
    retries: 0, tryCatch: 0, tables: 0, reads: 0, writes: 0, dialogs: 0,
    byGroup: { Web: 0, Data: 0, Control: 0, Exception: 0, Interaction: 0, Utility: 0 }
  };
  const walk = (arr, d) => {
    stats.depth = Math.max(stats.depth, d);
    for (const b of arr) {
      stats.total++;
      if (b.enabled !== false) stats.enabled++;
      if (b.type === "extract") stats.extracts++;
      if (b.type === "log") stats.logs++;
      if (b.type === "retry") stats.retries++;
      if (b.type === "try") stats.tryCatch++;
      if (b.type === "dialog") stats.dialogs++;
      if (b.type === "table") {
        stats.tables++;
        stats.reads += (b.params.readBindings || []).length;
        stats.writes += (b.params.writeBindings || []).length;
      }
      const def = BLOCK_DEFS[b.type];
      const grp = def?.group || "Utility";
      if (stats.byGroup[grp] !== undefined) stats.byGroup[grp]++;
      if (b.containers) for (const cp of Object.keys(b.containers)) walk(b.containers[cp], d + 1);
    }
  };
  walk(state.blocks, 1);

  const inputsCount = Object.keys(state.meta.inputs || {}).length;
  const overview = $("cfgStatsOverview");
  if (overview) {
    overview.innerHTML = `
      <div class="cfg-stat-mini ${stats.total ? "hi" : ""}"><div class="csm-num">${stats.total}</div><div class="csm-lbl">Tổng block</div></div>
      <div class="cfg-stat-mini"><div class="csm-num">${stats.enabled}</div><div class="csm-lbl">Đang bật</div></div>
      <div class="cfg-stat-mini"><div class="csm-num">${stats.depth}</div><div class="csm-lbl">Độ sâu</div></div>
      <div class="cfg-stat-mini"><div class="csm-num">${inputsCount}</div><div class="csm-lbl">Inputs</div></div>
      <div class="cfg-stat-mini"><div class="csm-num">${stats.extracts}</div><div class="csm-lbl">Extract</div></div>
      <div class="cfg-stat-mini"><div class="csm-num">${stats.logs}</div><div class="csm-lbl">Log</div></div>
      <div class="cfg-stat-mini"><div class="csm-num">${stats.dialogs}</div><div class="csm-lbl">Dialog</div></div>
      <div class="cfg-stat-mini"><div class="csm-num">${stats.retries}</div><div class="csm-lbl">Retry</div></div>
      <div class="cfg-stat-mini"><div class="csm-num">${stats.tryCatch}</div><div class="csm-lbl">Try/Catch</div></div>
      <div class="cfg-stat-mini ${stats.tables ? "hi" : ""}"><div class="csm-num">${stats.tables}</div><div class="csm-lbl">Bảng tính</div></div>`;
  }

  const bd = $("cfgStatsBreakdown");
  if (bd) {
    const total = Math.max(1, stats.total);
    bd.innerHTML = Object.entries(stats.byGroup).map(([grp, cnt]) => {
      const pct = Math.round((cnt / total) * 100);
      const cls = grp.toLowerCase();
      return `<div class="cfg-breakdown-row">
        <span class="cfg-breakdown-label">${esc(grp)}</span>
        <div class="cfg-breakdown-bar"><div class="cfg-breakdown-fill ${cls}" style="width:${pct}%"></div></div>
        <span class="cfg-breakdown-value">${cnt} (${pct}%)</span>
      </div>`;
    }).join("");
  }

  const cx = computeComplexity(stats);
  const cxFill = $("cfgComplexityFill");
  const cxLabel = $("cfgComplexityLabel");
  if (cxFill) cxFill.style.width = (cx.score * 10) + "%";
  if (cxLabel) cxLabel.textContent = `${cx.score}/10`;
}


function computeComplexity(stats) {
  const control = stats.byGroup.Control || 0;
  const exception = stats.byGroup.Exception || 0;
  const interaction = stats.byGroup.Interaction || 0;
  const raw = stats.total * 0.3 + stats.depth * 1.5 + control * 0.8 + exception * 0.5 + interaction * 0.4;
  const score = Math.min(10, Math.max(0, Math.round(raw)));
  return { score, raw };
}


function runHealthCheck() {
  const result = { errors: [], warnings: [], infos: [], ts: Date.now() };

  if (!state.meta.id) result.errors.push({ code: "id-empty", title: "ID trống", detail: "Scenario phải có ID" });
  else if (!/^[a-zA-Z_][a-zA-Z0-9_.\-]*$/.test(state.meta.id)) {
    result.errors.push({ code: "id-invalid", title: "ID không hợp lệ", detail: state.meta.id });
  }
  if (state.meta.version && !/^\d+\.\d+\.\d+/.test(state.meta.version)) {
    result.warnings.push({ code: "ver-not-semver", title: "Version không theo semver", detail: state.meta.version });
  }

  const selectorMap = new Map();
  const walkSelectors = (arr) => {
    for (const b of arr) {
      const sel = b.params?.selector;
      if (sel) {
        const list = selectorMap.get(sel) || [];
        list.push(b.id);
        selectorMap.set(sel, list);
      }
      if (b.containers) for (const cp of Object.keys(b.containers)) walkSelectors(b.containers[cp]);
    }
  };
  walkSelectors(state.blocks);
  for (const [sel, ids] of selectorMap) {
    if (ids.length > 1) {
      result.warnings.push({
        code: "dup-selector",
        title: `Selector trùng: ${sel}`,
        detail: `${ids.length} block: ${ids.join(", ")}`,
        jumpTo: ids[0]
      });
    }
  }

  const analysis = analyzeVariables();
  if (analysis.orphanCount > 0) {
    const names = analysis.orphans.map(o => o.name);
    result.errors.push({
      code: "orphan-vars",
      title: `${analysis.orphanCount} biến undefined`,
      detail: names.slice(0, 5).join(", ") + (names.length > 5 ? "..." : ""),
      jumpTo: analysis.orphans[0]?.blocks[0]
    });
  }

  const unusedNames = [];
  for (const [name, info] of analysis.declared) {
    if (!analysis.usedSet.has(name) && info.kind !== "input") unusedNames.push(name);
  }
  if (unusedNames.length > 0) {
    result.warnings.push({
      code: "unused-vars",
      title: `${unusedNames.length} biến chưa dùng`,
      detail: unusedNames.slice(0, 5).join(", ") + (unusedNames.length > 5 ? "..." : "")
    });
  }

  let disabledCount = 0;
  const walkDisabled = (arr) => {
    for (const b of arr) {
      if (b.enabled === false) disabledCount++;
      if (b.containers) for (const cp of Object.keys(b.containers)) walkDisabled(b.containers[cp]);
    }
  };
  walkDisabled(state.blocks);
  if (disabledCount > 0) {
    result.infos.push({ code: "disabled-blocks", title: `${disabledCount} block bị tắt`, detail: "Sẽ không được compile vào scenario" });
  }
  if (state.blocks.length === 0) {
    result.infos.push({ code: "empty-scenario", title: "Chưa có block nào", detail: "Scenario trống" });
  }

  try {
    const { compileScenario } = hooks;
    const sc = (compileScenario || (() => ({ steps: [] })))();
    const errs = validateScenario(sc);
    if (errs.length) result.errors.push({ code: "schema", title: `${errs.length} lỗi schema`, detail: errs[0] });
  } catch (e) {
    result.errors.push({ code: "schema", title: "Schema lỗi", detail: e.message });
  }

  state.healthResult = result;
  renderHealthList(result);
  return result;
}


function renderHealthList(result) {
  const sum = $("cfgHealthSummary"), list = $("cfgHealthList");
  if (!sum || !list) return;

  const errN = result.errors.length;
  const warnN = result.warnings.length;
  const infoN = result.infos.length;

  const badges = [];
  if (errN > 0) badges.push(`<span class="hs-badge err">✗ ${errN} lỗi</span>`);
  if (warnN > 0) badges.push(`<span class="hs-badge warn">⚠ ${warnN} cảnh báo</span>`);
  if (infoN > 0) badges.push(`<span class="hs-badge info">ℹ ${infoN} info</span>`);
  if (!errN && !warnN && !infoN) badges.push(`<span class="hs-badge ok">✓ Không có vấn đề</span>`);
  sum.innerHTML = emojisToSvg(badges.join(""));

  const all = [
    ...result.errors.map(x => ({ ...x, sev: "error", icon: "✗" })),
    ...result.warnings.map(x => ({ ...x, sev: "warn", icon: "⚠" })),
    ...result.infos.map(x => ({ ...x, sev: "info", icon: "ℹ" }))
  ];

  if (!all.length) {
    list.innerHTML = emojisToSvg(`<div class="cfg-health-empty">✓ Tất cả kiểm tra đều pass</div>`);
    return;
  }

  list.innerHTML = emojisToSvg(all.map((x) => `
    <div class="cfg-health-item sev-${x.sev}">
      <span class="chi-icon">${x.icon}</span>
      <div class="chi-body">
        <div class="chi-title">${esc(x.title)}</div>
        ${x.detail ? `<div class="chi-detail">${esc(x.detail)}</div>` : ""}
        ${x.jumpTo ? `<button class="chi-jump" data-health-jump="${esc(x.jumpTo)}">→ Nhảy tới block</button>` : ""}
      </div>
    </div>`).join(""));

  list.querySelectorAll("[data-health-jump]").forEach(btn => {
    btn.addEventListener("click", () => renderers.jumpToBlock?.(btn.dataset.healthJump));
  });
}


// ═══════════════════════════════════════════════════════════
// TIME FORMAT HELPERS (dùng bởi renderMetadata — chuyển từ vars chunk)
// ═══════════════════════════════════════════════════════════
function fmtRelativeTime(ts) {
  if (!ts) return "—";
  const diff = Date.now() - ts;
  if (diff < 60000) return "vừa xong";
  if (diff < 3600000) return Math.floor(diff / 60000) + " phút trước";
  if (diff < 86400000) return Math.floor(diff / 3600000) + " giờ trước";
  if (diff < 604800000) return Math.floor(diff / 86400000) + " ngày trước";
  return new Date(ts).toLocaleString("vi-VN");
}

function fmtDateTime(ts) {
  if (!ts) return "—";
  return new Date(ts).toLocaleString("vi-VN", {
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit"
  });
}


function renderMetadata() {
  const el = $("cfgMetadataRows");
  if (!el) return;
  const { compileScenario } = hooks;
  const sc = (compileScenario || (() => ({})))();
  const size = new Blob([JSON.stringify(sc)]).size;
  const storageKey = "paw:scenario:" + (state.meta.id || "(chưa có)");
  const sc_stored = state._storedScenario;
  const createdTs = sc_stored && sc_stored.__createdAt;
  const modifiedTs = state._justSaved || (sc_stored && sc_stored.__modifiedAt);

  el.innerHTML = [
    { lbl: "Tạo lúc", val: createdTs ? fmtDateTime(createdTs) : "(không có dữ liệu)" },
    { lbl: "Sửa lần cuối", val: modifiedTs ? fmtRelativeTime(modifiedTs) : "(chưa lưu)" },
    { lbl: "Dung lượng", val: fmtBytes(size) },
    { lbl: "Số block gốc", val: String(state.blocks.length) },
    { lbl: "Tổng block", val: String(_countTotalBlocks()) },
    { lbl: "Storage key", val: storageKey }
  ].map(r => `
    <div class="cfg-meta-row">
      <span class="cmr-lbl">${esc(r.lbl)}</span>
      <span class="cmr-val ${r.val.startsWith("(") ? "muted" : ""}">${esc(r.val)}</span>
    </div>`).join("");
}


function _countTotalBlocks() {
  let n = 0;
  const walk = (arr) => arr.forEach(b => {
    n++;
    if (b.containers) Object.values(b.containers).forEach(walk);
  });
  walk(state.blocks);
  return n;
}


export function bindConfigTab() {
  const metaId = $("metaId");
  if (metaId && !metaId._pawBound) {
    metaId._pawBound = true;
    metaId.addEventListener("input", () => {
      state.meta.id = metaId.value.trim();
      if (state.nameAutoSync) {
        state.meta.name = state.meta.id;
        const nm = $("metaName"); if (nm) nm.value = state.meta.id;
      }
      validateMetaId();
      renderMetadata();
    });
    metaId.addEventListener("blur", () => { validateMetaId(); runHealthCheck(); });
  }
  const metaName = $("metaName");
  if (metaName && !metaName._pawBound) {
    metaName._pawBound = true;
    metaName.addEventListener("input", () => { state.meta.name = metaName.value; state.nameAutoSync = false; });
  }
  const metaVer = $("metaVer");
  if (metaVer && !metaVer._pawBound) {
    metaVer._pawBound = true;
    metaVer.addEventListener("input", () => { state.meta.version = metaVer.value; validateMetaVer(); });
    metaVer.addEventListener("blur", () => { validateMetaVer(); runHealthCheck(); });
  }
  const metaDesc = $("metaDesc");
  if (metaDesc && !metaDesc._pawBound) {
    metaDesc._pawBound = true;
    metaDesc.addEventListener("input", () => { state.meta.description = metaDesc.value; renderMetadata(); });
  }
  const metaAuthor = $("metaAuthor");
  if (metaAuthor && !metaAuthor._pawBound) {
    metaAuthor._pawBound = true;
    metaAuthor.addEventListener("input", () => { state.meta.author = metaAuthor.value; });
  }
  const tagsInput = $("metaTagsInput");
  if (tagsInput && !tagsInput._pawBound) {
    tagsInput._pawBound = true;
    tagsInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(tagsInput.value); tagsInput.value = ""; }
      else if (e.key === "Backspace" && !tagsInput.value) {
        if (state.meta.tags?.length) { state.meta.tags.pop(); renderTags(); }
      }
    });
    tagsInput.addEventListener("blur", () => {
      if (tagsInput.value.trim()) { addTag(tagsInput.value); tagsInput.value = ""; }
    });
  }
  const addInputBtn = $("cfgAddInput");
  if (addInputBtn && !addInputBtn._pawBound) {
    addInputBtn._pawBound = true;
    addInputBtn.addEventListener("click", () => {
      if (!state.meta.inputs) state.meta.inputs = {};
      let n = 1, name = "input" + n;
      while (Object.prototype.hasOwnProperty.call(state.meta.inputs, name)) { n++; name = "input" + n; }
      state.meta.inputs[name] = "";
      renderInputsTable(); renderInputsPreview();
    });
  }
  const editJsonBtn = $("cfgEditInputsJson");
  if (editJsonBtn && !editJsonBtn._pawBound) {
    editJsonBtn._pawBound = true;
    editJsonBtn.addEventListener("click", toggleInputsJsonView);
  }
  const metaInputs = $("metaInputs");
  if (metaInputs && !metaInputs._pawBound) {
    metaInputs._pawBound = true;
    metaInputs.addEventListener("input", updateMetaInputsStatus);
    metaInputs.addEventListener("blur", () => {
      try {
        const parsed = JSON.parse(metaInputs.value || "{}");
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          state.meta.inputs = parsed;
          renderInputsPreview();
          renderCfgStats();
        }
      } catch {}
    });
  }

  const saveMeta = $("cfgSaveMeta");
  if (saveMeta && !saveMeta._pawBound) {
    saveMeta._pawBound = true;
    saveMeta.addEventListener("click", async () => {
      const { forceCommit, compileScenario, setMasterStatus, toastOk, toastErr } = hooks;
      forceCommit?.();
      const sc = compileScenario?.() || {};
      const errs = validateScenario(sc);
      if (errs.length) { toastErr?.("Không thể lưu", errs[0]); return; }
      setMasterStatus?.("busy", "Đang lưu meta...");
      state._justSaved = Date.now();
      const r = await send({ type: MSG.SAVE_SCENARIO, scenario: sc });
      if (r.ok) {
        toastOk?.("Đã lưu meta", sc.id);
        setMasterStatus?.("ok", "Đã lưu: " + sc.id);
        renderMetadata();
      } else {
        state._justSaved = 0;
        toastErr?.("Lưu thất bại", r.error);
        setMasterStatus?.("error", "Lỗi: " + r.error);
      }
    });
  }

  const dupBtn = $("cfgDuplicate");
  if (dupBtn && !dupBtn._pawBound) {
    dupBtn._pawBound = true;
    dupBtn.addEventListener("click", duplicateScenario);
  }

  const expBtn = $("cfgExport");
  if (expBtn && !expBtn._pawBound) {
    expBtn._pawBound = true;
    expBtn.addEventListener("click", () => {
      const { forceCommit, compileScenario, toastOk, setMasterStatus } = hooks;
      forceCommit?.();
      const sc = compileScenario?.() || {};
      const blob = new Blob([JSON.stringify(sc, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = (sc.id || "scenario") + ".paw.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toastOk?.("Đã export", a.download);
      setMasterStatus?.("ok", "Đã export: " + a.download);
    });
  }

  const valBtn = $("cfgValidate");
  if (valBtn && !valBtn._pawBound) {
    valBtn._pawBound = true;
    valBtn.addEventListener("click", () => {
      const { forceCommit, toastOk, toastInfo } = hooks;
      forceCommit?.();
      const r = runHealthCheck();
      if (!r.errors.length && !r.warnings.length) toastOk?.("Validate OK", "Không có lỗi hay cảnh báo");
      else toastInfo?.("Validate xong", `${r.errors.length} lỗi, ${r.warnings.length} cảnh báo`);
    });
  }

  const cleanBtn = $("cfgCleanUnused");
  if (cleanBtn && !cleanBtn._pawBound) {
    cleanBtn._pawBound = true;
    cleanBtn.addEventListener("click", () => {
      const { toastInfo } = hooks;
      const analysis = analyzeVariables();
      const unusedNames = [];
      for (const [name, info] of analysis.declared) {
        if (!analysis.usedSet.has(name) && info.kind !== "input") unusedNames.push(name);
      }
      if (!unusedNames.length) { toastInfo?.("Không có biến chưa dùng", ""); return; }
      renderers.bulkDeleteUnused?.(unusedNames);
    });
  }

  const recheck = $("cfgRecheck");
  if (recheck && !recheck._pawBound) {
    recheck._pawBound = true;
    recheck.addEventListener("click", () => {
      const { forceCommit, toastInfo } = hooks;
      forceCommit?.();
      runHealthCheck();
      toastInfo?.("Đã chạy lại", "Health check hoàn tất");
    });
  }
}


async function duplicateScenario() {
  const { forceCommit, compileScenario, setMasterStatus, toastOk, toastErr } = hooks;
  forceCommit?.();
  const newId = state.meta.id + ".copy-" + Date.now().toString(36);
  if (!confirm(`Nhân bản kịch bản?\n\nID mới: ${newId}`)) return;
  const sc = compileScenario?.() || {};
  sc.id = newId;
  sc.name = (state.meta.name || state.meta.id) + " (copy)";
  setMasterStatus?.("busy", "Đang nhân bản...");
  state._justSaved = Date.now();
  const r = await send({ type: MSG.SAVE_SCENARIO, scenario: sc });
  if (r.ok) {
    toastOk?.("Đã nhân bản", newId);
    setMasterStatus?.("ok", "Đã nhân bản: " + newId);
  } else {
    state._justSaved = 0;
    toastErr?.("Nhân bản thất bại", r.error);
    setMasterStatus?.("error", "Lỗi: " + r.error);
  }
}

registerRenderer("renderConfigTab", renderConfigTab);
