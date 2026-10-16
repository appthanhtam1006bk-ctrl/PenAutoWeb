// ============================================================
// PenAutoWeb — Designer Core (pure logic, no UI)
// ⭐ v3.18.0 — Helpers + BoundedMap + BlockTree + Compile/Decompile
//              + AnalyzeVars
//
// Vai trò:
//   · Toàn bộ logic thuần (không UI, không log, không panel).
//   · Được import bởi designer.js + designer.log.js +
//     designer.panels.js + designer.table.js.
//   · Không import file nào trong nhóm designer.*.
//
// Contract bất dịch:
//   · Shape step/block sau compile/decompile giữ 100% như cũ.
//   · Migration idempotent — gọi nhiều lần ra cùng kết quả.
// ============================================================

import {
  // ─── Core defs ───
  BLOCK_DEFS, ADVANCED_FIELDS, createBlock,

  // ─── Nested helpers ───
  getNested, setNested,

  // ─── Table ───
  TABLE_ADVANCED_DEFAULTS,
  READ_BINDING_DEFAULTS, WRITE_BINDING_DEFAULTS,

  // ─── Click / Input ───
  CLICK_SIMPLE_DEFAULTS, CLICK_CONDITIONAL_DEFAULTS,
  INPUT_TEXT_DEFAULTS, INPUT_MIXED_DEFAULTS,
  migrateClickFlatToNested, migrateInputFlatToNested,

  // ─── Set ───
  detectSetValueType,

  // ─── forEach ───
  FOREACH_ARRAY_DEFAULTS, FOREACH_OBJECT_DEFAULTS,
  FOREACH_RANGE_DEFAULTS, FOREACH_TIMES_DEFAULTS,
  migrateForEachFlatToNested,

  // ─── while ───
  WHILE_CONDITION_DEFAULTS, WHILE_DOWHILE_DEFAULTS, WHILE_UNTIL_DEFAULTS,
  migrateWhileFlatToNested,

  // ─── break / continue ───
  BREAK_CONDITIONAL_DEFAULTS, CONTINUE_CONDITIONAL_DEFAULTS,
  migrateBreakFlatToNested, migrateContinueFlatToNested,

  // ─── call ───
  CALL_SIMPLE_DEFAULTS, CALL_OUTPUT_DEFAULTS,
  migrateCallFlatToNested,

  // ─── return ───
  RETURN_VALUE_DEFAULTS, RETURN_CONDITIONAL_DEFAULTS,
  migrateReturnFlatToNested,

  // ─── throw ───
  THROW_MESSAGE_DEFAULTS, THROW_STRUCTURED_DEFAULTS, THROW_PRESET_DEFAULTS,
  migrateThrowFlatToNested,

  // ─── try / retry ───
  TRY_SIMPLE_DEFAULTS, TRY_WITH_FINALLY_DEFAULTS, TRY_RETRY_CATCH_DEFAULTS,
  RETRY_FIXED_DEFAULTS, RETRY_EXPONENTIAL_DEFAULTS, RETRY_UNTIL_DEFAULTS,

  // ─── navigate ───
  NAVIGATE_SIMPLE_DEFAULTS, NAVIGATE_RELATIVE_DEFAULTS, NAVIGATE_HISTORY_DEFAULTS,
  migrateNavigateFlatToNested,

  // ─── select ───
  SELECT_VALUE_DEFAULTS, SELECT_LABEL_DEFAULTS,
  SELECT_OPTION_INDEX_DEFAULTS, SELECT_MULTI_DEFAULTS,
  migrateSelectFlatToNested,

  // ─── check ───
  CHECK_SIMPLE_DEFAULTS,
  migrateCheckFlatToNested,

  // ─── hover ───
  HOVER_SIMPLE_DEFAULTS, HOVER_CONDITIONAL_DEFAULTS,
  migrateHoverFlatToNested,

  // ─── scroll ───
  SCROLL_ELEMENT_DEFAULTS, SCROLL_PAGE_DEFAULTS, SCROLL_INFINITE_DEFAULTS,
  migrateScrollFlatToNested,

  // ─── upload ───
  UPLOAD_FILE_DEFAULTS, UPLOAD_MULTI_DEFAULTS, UPLOAD_BASE64_DEFAULTS,
  migrateUploadFlatToNested,

  // ─── screenshot ───
  SCREENSHOT_VIEWPORT_DEFAULTS, SCREENSHOT_FULLPAGE_DEFAULTS,
  SCREENSHOT_ELEMENT_DEFAULTS, SCREENSHOT_REGION_DEFAULTS,
  migrateScreenshotFlatToNested,

  // ─── sleep ───
  SLEEP_FIXED_DEFAULTS, SLEEP_RANDOM_DEFAULTS, SLEEP_UNTIL_DEFAULTS,
  migrateSleepFlatToNested,

  // ─── log ───
  LOG_MESSAGE_DEFAULTS, LOG_STRUCTURED_DEFAULTS, LOG_TABLE_DEFAULTS,
  migrateLogFlatToNested,

  // ─── dialog ───
  migrateDialogFlatToNested
} from "./blockDefs.js";

import { MSG } from "../shared/constants.js";
import { compileBlock as compileBlockPure } from "./blockDefs.js";
import { makeDefaultWorkbook, countSheets } from "./workbookHelpers.js";
import { state } from "./designer.state.js";

// ═══════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════
export const SETTINGS_KEY = "paw:settings";
export const SAVE_GUARD_MS = 5000;

// ═══════════════════════════════════════════════════════════
// BOUNDED MAP (LRU)
// ═══════════════════════════════════════════════════════════
export class BoundedMap extends Map {
  constructor(max = 5000) {
    super();
    this._max = Math.max(50, Number(max) || 5000);
  }
  set(k, v) {
    if (super.has(k)) super.delete(k);
    super.set(k, v);
    if (super.size > this._max) {
      const firstKey = super.keys().next().value;
      if (firstKey !== undefined) super.delete(firstKey);
    }
    return this;
  }
}

// ═══════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════
export const $ = (id) => document.getElementById(id);

export const send = (m) => new Promise(res => {
  chrome.runtime.sendMessage(m, (r) => {
    if (chrome.runtime.lastError) {
      return res({ ok: false, error: chrome.runtime.lastError.message });
    }
    res(r || { ok: false, error: "no response" });
  });
});

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

export const uid = () => "b-" + Math.random().toString(36).slice(2, 10);
export const branchId = () => "br-" + Math.random().toString(36).slice(2, 10);

export function forceCommit() {
  try {
    const el = document.activeElement;
    if (el && typeof el.blur === "function") el.blur();
  } catch {}
}

export function downloadBlob(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ═══════════════════════════════════════════════════════════
// CONTAINER RESOLVER
// ═══════════════════════════════════════════════════════════
export function resolveFirstContainerPath(block, def) {
  if (!def || !def.containers || !def.containers.length) return null;
  const first = def.containers[0];

  if (first.kind === "list") {
    const items = (block.params && block.params[first.path]) || [];
    const bodyKey = first.itemBodyKey || "do";
    if (items.length === 0) return null;
    return `${first.path}.0.${bodyKey}`;
  }
  return first.path;
}

export function collectContainerPaths(block, def) {
  if (!def || !def.containers || !def.containers.length) return [];
  const paths = [];
  for (const c of def.containers) {
    if (c.kind === "list") {
      const items = (block.params && block.params[c.path]) || [];
      const bodyKey = c.itemBodyKey || "do";
      items.forEach((_, i) => paths.push(`${c.path}.${i}.${bodyKey}`));
    } else {
      paths.push(c.path);
    }
  }
  return paths;
}

// ═══════════════════════════════════════════════════════════
// BLOCK TREE
// ═══════════════════════════════════════════════════════════
export function findPath(id, arr = state.blocks, chain = []) {
  for (let i = 0; i < arr.length; i++) {
    const b = arr[i];
    if (b.id === id) return { arr, index: i, block: b, chain };
    if (b.containers) {
      for (const cp of Object.keys(b.containers)) {
        const r = findPath(id, b.containers[cp], [...chain, { block: b, containerPath: cp }]);
        if (r) return r;
      }
    }
  }
  return null;
}

export function findBlock(id) {
  const r = findPath(id);
  return r ? r.block : null;
}

export function removeBlock(id) {
  const info = findPath(id);
  if (!info) return null;
  info.arr.splice(info.index, 1);
  return info.block;
}

export function insertAfter(refId, block) {
  const info = findPath(refId);
  if (!info) { state.blocks.push(block); return; }
  info.arr.splice(info.index + 1, 0, block);
}

export function resolveInsertPath(sel) {
  const def = BLOCK_DEFS[sel.type];
  if (!def || !def.containers || !def.containers.length) return null;
  if (state.selectedBranchPath) {
    const validPaths = collectContainerPaths(sel, def);
    if (validPaths.includes(state.selectedBranchPath)) return state.selectedBranchPath;
  }
  return resolveFirstContainerPath(sel, def);
}

export function insertForNewAction(block) {
  const sel = state.selectedId ? findBlock(state.selectedId) : null;
  if (!sel) { state.blocks.push(block); return; }

  const def = BLOCK_DEFS[sel.type];
  if (def && def.containers && def.containers.length) {
    const path = resolveInsertPath(sel);
    if (!path) { insertAfter(sel.id, block); return; }
    if (!sel.containers) sel.containers = {};
    if (!sel.containers[path]) sel.containers[path] = [];
    state.collapsed.delete(sel.id);
    sel.containers[path].unshift(block);
    return;
  }
  insertAfter(sel.id, block);
}

export function insertManyForNewActions(blocks) {
  const sel = state.selectedId ? findBlock(state.selectedId) : null;
  if (!sel) { for (const b of blocks) state.blocks.push(b); return; }

  const def = BLOCK_DEFS[sel.type];
  if (def && def.containers && def.containers.length) {
    const path = resolveInsertPath(sel);
    if (!path) {
      const info = findPath(sel.id);
      if (!info) { for (const b of blocks) state.blocks.push(b); return; }
      let idx = info.index + 1;
      for (const b of blocks) info.arr.splice(idx++, 0, b);
      return;
    }
    if (!sel.containers) sel.containers = {};
    if (!sel.containers[path]) sel.containers[path] = [];
    state.collapsed.delete(sel.id);
    for (let i = blocks.length - 1; i >= 0; i--) sel.containers[path].unshift(blocks[i]);
    return;
  }
  const info = findPath(sel.id);
  if (!info) { for (const b of blocks) state.blocks.push(b); return; }
  let idx = info.index + 1;
  for (const b of blocks) info.arr.splice(idx++, 0, b);
}

export function indentBlock(id) {
  const info = findPath(id);
  if (!info || info.index === 0) return false;
  const sib = info.arr[info.index - 1];
  const def = BLOCK_DEFS[sib.type];
  if (!def || !def.containers || !def.containers.length) return false;
  const targetPath = resolveFirstContainerPath(sib, def);
  if (!targetPath) return false;
  if (!sib.containers) sib.containers = {};
  if (!sib.containers[targetPath]) sib.containers[targetPath] = [];
  sib.containers[targetPath].push(info.block);
  info.arr.splice(info.index, 1);
  state.collapsed.delete(sib.id);
  return true;
}

export function outdentBlock(id) {
  const info = findPath(id);
  if (!info || info.chain.length === 0) return false;
  const parentBlock = info.chain[info.chain.length - 1].block;
  const parentInfo = findPath(parentBlock.id);
  info.arr.splice(info.index, 1);
  parentInfo.arr.splice(parentInfo.index + 1, 0, info.block);
  return true;
}

export function moveUp(id) {
  const info = findPath(id);
  if (!info || info.index === 0) return false;
  const [b] = info.arr.splice(info.index, 1);
  info.arr.splice(info.index - 1, 0, b);
  return true;
}

export function moveDown(id) {
  const info = findPath(id);
  if (!info || info.index >= info.arr.length - 1) return false;
  const [b] = info.arr.splice(info.index, 1);
  info.arr.splice(info.index + 1, 0, b);
  return true;
}

// ═══════════════════════════════════════════════════════════
// BLOCK FACTORY
// ═══════════════════════════════════════════════════════════
export function makeBlock(type) {
  const b = createBlock(type);
  b.enabled = true;
  b.note = "";
  b.delay = 0;
  return b;
}

export function reId(block) {
  block.id = uid();
  if (block.containers) Object.values(block.containers).forEach(arr => arr.forEach(reId));
}

// ═══════════════════════════════════════════════════════════
// FLATTEN
// ═══════════════════════════════════════════════════════════
export function flatten(arr, depth, out) {
  for (const b of arr) {
    out.push({ kind: "block", block: b, depth });
    const def = BLOCK_DEFS[b.type];
    if (!def || !def.containers || !def.containers.length) continue;
    if (state.collapsed.has(b.id)) continue;

    let totalRows = 0;
    for (const c of def.containers) {
      if (c.kind === "list") {
        const items = (b.params && b.params[c.path]) || [];
        totalRows += items.length;
      } else totalRows += 1;
    }
    const multi = totalRows > 1;

    for (const c of def.containers) {
      if (c.kind === "list") {
        const items = (b.params && b.params[c.path]) || [];
        const bodyKey = c.itemBodyKey || "do";
        const itemPrefix = c.itemLabelPrefix || "Item";
        const condKey = c.itemCondKey || "cond";

        items.forEach((item, i) => {
          const cp = `${c.path}.${i}.${bodyKey}`;
          const sub = (b.containers && b.containers[cp]) || [];

          if (multi) {
            let label;
            if (i === 0) label = c.primaryLabel || "Then";
            else label = `${itemPrefix} #${i}`;
            const cond = (item && typeof item === "object" && item[condKey])
              ? String(item[condKey]) : "";
            out.push({
              kind: "branch", block: b, depth, path: cp, label,
              primary: i === 0, cond, branchIndex: i, isList: true
            });
          }
          flatten(sub, depth + 1, out);
        });
      } else {
        const sub = (b.containers && b.containers[c.path]) || [];
        if (multi) {
          out.push({
            kind: "branch", block: b, depth, path: c.path,
            label: c.label, primary: false
          });
        }
        flatten(sub, depth + 1, out);
      }
    }
    out.push({ kind: "end", block: b, depth });
  }
}

// ═══════════════════════════════════════════════════════════
// SELECTION
// ═══════════════════════════════════════════════════════════
export function setSingleSelection(id) {
  state.selectedIds.clear();
  state.selectedIds.add(id);
  state.selectedId = id;
  state.anchorId = id;
  state.selectedBranchPath = null;
}

export function toggleSelection(id) {
  if (state.selectedIds.has(id)) {
    state.selectedIds.delete(id);
    if (state.selectedId === id) {
      state.selectedId = state.selectedIds.size
        ? [...state.selectedIds][state.selectedIds.size - 1]
        : null;
    }
  } else {
    state.selectedIds.add(id);
    state.selectedId = id;
    state.anchorId = id;
  }
  state.selectedBranchPath = null;
}

export function rangeSelection(id) {
  const ids = state.flatBlockIds;
  const anchorIdx = ids.indexOf(state.anchorId ?? state.selectedId);
  const idx = ids.indexOf(id);
  if (anchorIdx < 0 || idx < 0) { setSingleSelection(id); return; }
  const [a, b] = anchorIdx < idx ? [anchorIdx, idx] : [idx, anchorIdx];
  state.selectedIds.clear();
  for (let i = a; i <= b; i++) state.selectedIds.add(ids[i]);
  state.selectedId = id;
  state.selectedBranchPath = null;
}

export function clearSelection() {
  state.selectedIds.clear();
  state.selectedId = null;
  state.anchorId = null;
  state.selectedBranchPath = null;
}

export function getSelectedInOrder() {
  return state.flatBlockIds.filter(id => state.selectedIds.has(id));
}

// ═══════════════════════════════════════════════════════════
// COMPILE
// ═══════════════════════════════════════════════════════════
function setPath(obj, path, value) {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (typeof cur[parts[i]] !== "object" || cur[parts[i]] === null) cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}

export function compileList(blocks) {
  // ⭐ v3.20.1 (P1): param-clone ủy thác cho blockDefs.compileBlock
  // (single source cho workbook isDoc-filter + deep-clone).
  // Core chỉ giữ trách nhiệm state-aware: skip disabled, delay→sleep,
  // note, __blockId, và đệ quy containers CÓ lọc.
  const out = [];
  for (const b of blocks) {
    if (b.enabled === false) continue;
    if (Number(b.delay) > 0) out.push({ type: "sleep", ms: Number(b.delay) });

    const step = compileBlockPure(b);
    if (b.note) step.note = b.note;
    step.__blockId = b.id;
    if (b.containers) {
      for (const cp of Object.keys(b.containers)) {
        setPath(step, cp, compileList(b.containers[cp]));
      }
    }
    out.push(step);
  }
  return out;
}

export function compileScenario() {
  const sc = {
    $schema: "penautoweb/1.0",
    tool: "PenAutoWeb",
    id: state.meta.id,
    name: state.meta.name,
    version: state.meta.version || "1.0.0",
    inputs: state.meta.inputs || {},
    steps: compileList(state.blocks)
  };
  if (state.meta.description) sc.description = state.meta.description;
  if (state.meta.author) sc.author = state.meta.author;
  if (Array.isArray(state.meta.tags) && state.meta.tags.length) {
    sc.tags = state.meta.tags.slice();
  }
  return sc;
}

// ═══════════════════════════════════════════════════════════
// DECOMPILE
// ═══════════════════════════════════════════════════════════
export function decompileList(steps) {
  const out = [];
  let i = 0;
  while (i < steps.length) {
    const s = steps[i];
    if (s.type === "sleep" && i + 1 < steps.length && BLOCK_DEFS[steps[i + 1].type]) {
      const b = decompileStep(steps[i + 1]);
      b.delay = Number(s.ms) || 0;
      out.push(b);
      i += 2;
      continue;
    }
    if (!BLOCK_DEFS[s.type]) { i++; continue; }
    out.push(decompileStep(s));
    i++;
  }
  return out;
}

// ─── if migration ───
function migrateIfStepForDesigner(block, step, def) {
  const hasBranches = Array.isArray(step.branches) && step.branches.length > 0;
  const isLegacy = !hasBranches && (step.then || step.else || step.cond);

  block.containers = block.containers || {};

  if (isLegacy) {
    const cond = typeof step.cond === "string" ? step.cond : "true";
    const thenArr = Array.isArray(step.then) ? step.then : [];
    const elseArr = Array.isArray(step.else) ? step.else : [];

    block.params.condMode = "expression";
    block.params.cond = cond;
    block.params.condVisual = { logic: "and", rows: [] };
    block.params.condPreset = { type: "", params: {} };
    block.params.branches = [{ id: branchId(), cond }];

    block.containers["branches.0.do"] = thenArr.map(decompileStep);
    block.containers["default"] = elseArr.map(decompileStep);
    return;
  }

  const branchesRaw = Array.isArray(step.branches) ? step.branches : [];
  const defaultArr = Array.isArray(step.default) ? step.default : [];

  block.params.condMode = typeof step.condMode === "string" ? step.condMode : "expression";
  block.params.condVisual = (step.condVisual && typeof step.condVisual === "object")
    ? {
        logic: step.condVisual.logic || "and",
        rows: Array.isArray(step.condVisual.rows) ? step.condVisual.rows : []
      }
    : { logic: "and", rows: [] };
  block.params.condPreset = (step.condPreset && typeof step.condPreset === "object")
    ? {
        type: step.condPreset.type || "",
        params: step.condPreset.params || {}
      }
    : { type: "", params: {} };

  block.params.branches = branchesRaw.map((br) => ({
    id: br.id || branchId(),
    cond: typeof br.cond === "string" ? br.cond : "true"
  }));

  if (block.params.branches.length > 0) {
    block.params.cond = block.params.branches[0].cond;
  } else {
    block.params.cond = typeof step.cond === "string" ? step.cond : "true";
  }

  branchesRaw.forEach((br, i) => {
    const cp = `branches.${i}.do`;
    const doArr = Array.isArray(br.do) ? br.do : [];
    block.containers[cp] = doArr.map(decompileStep);
  });
  block.containers["default"] = defaultArr.map(decompileStep);
}

// ─── switch → if ───
function decompileSwitchToIf(step) {
  const expr = typeof step.expr === "string" ? step.expr.trim() : "{{ value }}";
  const cases = Array.isArray(step.cases) ? step.cases : [];
  const defaultArr = Array.isArray(step.default) ? step.default : [];

  const b = {
    id: uid(), type: "if",
    params: {
      condMode: "expression", cond: "true",
      condVisual: { logic: "and", rows: [] },
      condPreset: { type: "", params: {} },
      branches: []
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };

  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }

  const exprInner = expr.replace(/^\{\{\s*|\s*\}\}$/g, "").trim() || "value";

  cases.forEach((c, i) => {
    const match = c?.match;
    let cond;
    if (typeof match === "string") {
      const m = match.trim();
      if (m.startsWith("{{") && m.endsWith("}}")) cond = m;
      else {
        const isNum = /^-?\d+(\.\d+)?$/.test(m);
        const isBool = m === "true" || m === "false";
        const isNull = m === "null" || m === "undefined";
        let rhs;
        if (isNum || isBool || isNull) rhs = m;
        else rhs = JSON.stringify(m);
        cond = `{{ ${exprInner} === ${rhs} }}`;
      }
    } else if (match != null) {
      const str = String(match);
      const isNum = /^-?\d+(\.\d+)?$/.test(str);
      const isBool = str === "true" || str === "false";
      let rhs;
      if (isNum || isBool) rhs = str;
      else rhs = JSON.stringify(str);
      cond = `{{ ${exprInner} === ${rhs} }}`;
    } else cond = "{{ true }}";

    b.params.branches.push({ id: branchId(), cond });
    const doArr = Array.isArray(c?.do) ? c.do : [];
    b.containers[`branches.${i}.do`] = doArr.map(decompileStep);
  });

  if (b.params.branches.length > 0) b.params.cond = b.params.branches[0].cond;
  b.containers["default"] = defaultArr.map(decompileStep);
  return b;
}

// ─── wait* → wait master ───
function decompileWaitToMaster(step) {
  const modeMap = { waitFor: "element", waitNav: "nav", waitNet: "net", waitAny: "any" };
  const mode = modeMap[step.type];
  if (!mode) return null;

  const b = {
    id: uid(), type: "wait",
    params: {
      mode, selector: "", index: 1, state: "visible",
      waitUntil: "load", urlPattern: "", method: "any", statusCode: "",
      selectors: [], interval: 150, requireVisible: true, strategy: "first",
      as: "matched", asLabel: "matchedLabel", defaultValue: null,
      timeout: mode === "nav" ? 30000 : 10000
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };

  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }

  if (step.timeout !== undefined) b.params.timeout = Number(step.timeout) || 10000;

  if (mode === "element") {
    b.params.selector = step.selector || "";
    b.params.index = Number(step.index) || 1;
    b.params.state = step.state || "visible";
  } else if (mode === "nav") {
    b.params.waitUntil = step.waitUntil || "load";
  } else if (mode === "net") {
    b.params.urlPattern = step.urlPattern || "";
    b.params.method = step.method || "any";
    b.params.statusCode = step.statusCode || "";
  } else if (mode === "any") {
    const sels = Array.isArray(step.selectors) ? step.selectors : [];
    b.params.selectors = sels.map(s => {
      if (typeof s === "string") return { selector: s, label: s, priority: 0 };
      return {
        selector: s?.selector || "",
        label: s?.label || s?.selector || "",
        priority: Number(s?.priority) || 0
      };
    });
    b.params.interval = Number(step.interval) || 150;
    b.params.requireVisible = step.requireVisible !== false;
    b.params.strategy = step.strategy === "priority" ? "priority" : "first";
    b.params.as = step.as || "matched";
    b.params.asLabel = step.asLabel || "matchedLabel";
    b.params.defaultValue = step.defaultValue ?? null;
  }
  return b;
}

// ─── click nested ───
function decompileClickNested(step) {
  const b = {
    id: uid(), type: "click",
    params: {
      mode: step.mode || "simple",
      simple: JSON.parse(JSON.stringify(step.simple || CLICK_SIMPLE_DEFAULTS)),
      conditional: JSON.parse(JSON.stringify(step.conditional || CLICK_CONDITIONAL_DEFAULTS)),
      sequence: step.sequence && typeof step.sequence === "object" && !Array.isArray(step.sequence)
        ? {
            selector: step.sequence.selector || "",
            index: Number(step.sequence.index) || 1,
            items: Array.isArray(step.sequence.items) ? step.sequence.items : []
          }
        : { selector: "", index: 1, items: [] }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── input nested ───
function decompileInputNested(step) {
  const b = {
    id: uid(), type: "input",
    params: {
      mode: step.mode || "text",
      text: step.text && typeof step.text === "object" && !Array.isArray(step.text)
        ? { ...INPUT_TEXT_DEFAULTS, ...JSON.parse(JSON.stringify(step.text)) }
        : JSON.parse(JSON.stringify(INPUT_TEXT_DEFAULTS)),
      sequence: step.sequence && typeof step.sequence === "object" && !Array.isArray(step.sequence)
        ? {
            selector: step.sequence.selector || "",
            index: Number(step.sequence.index) || 1,
            sequence: Array.isArray(step.sequence.sequence) ? step.sequence.sequence : []
          }
        : { selector: "", index: 1, sequence: [] },
      mixed: step.mixed && typeof step.mixed === "object" && !Array.isArray(step.mixed)
        ? { ...INPUT_MIXED_DEFAULTS, ...JSON.parse(JSON.stringify(step.mixed)) }
        : JSON.parse(JSON.stringify(INPUT_MIXED_DEFAULTS)),
      typeDelay: Number(step.typeDelay) || 0,
      humanLike: step.humanLike === true,
      pressEnter: step.pressEnter === true,
      blurAfter: step.blurAfter === true,
      trusted: step.trusted === true || step.opt?.trusted === true
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── forEach nested ───
function decompileForEachNested(step) {
  const b = {
    id: uid(), type: "forEach",
    params: {
      mode: step.mode || "array",
      array: { ...FOREACH_ARRAY_DEFAULTS, ...(step.array || {}) },
      object: { ...FOREACH_OBJECT_DEFAULTS, ...(step.object || {}) },
      range: { ...FOREACH_RANGE_DEFAULTS, ...(step.range || {}) },
      times: { ...FOREACH_TIMES_DEFAULTS, ...(step.times || {}) },
      maxIter: Number(step.maxIter) || 10000
    },
    containers: { "do": [] },
    enabled: true, note: step.note || "", delay: 0
  };
  if (Array.isArray(step.do)) b.containers["do"] = step.do.map(decompileStep);
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── while nested ───
function decompileWhileNested(step) {
  const b = {
    id: uid(), type: "while",
    params: {
      mode: step.mode || "condition",
      condition: { ...WHILE_CONDITION_DEFAULTS, ...(step.condition || {}) },
      doWhile: { ...WHILE_DOWHILE_DEFAULTS, ...(step.doWhile || {}) },
      until: { ...WHILE_UNTIL_DEFAULTS, ...(step.until || {}) }
    },
    containers: { "do": [] },
    enabled: true, note: step.note || "", delay: 0
  };
  if (Array.isArray(step.do)) b.containers["do"] = step.do.map(decompileStep);
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── break nested ───
function decompileBreakNested(step) {
  const b = {
    id: uid(), type: "break",
    params: {
      mode: step.mode === "conditional" ? "conditional" : "simple",
      simple: {},
      conditional: { ...BREAK_CONDITIONAL_DEFAULTS, ...(step.conditional || {}) }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── continue nested ───
function decompileContinueNested(step) {
  const b = {
    id: uid(), type: "continue",
    params: {
      mode: step.mode === "conditional" ? "conditional" : "simple",
      simple: {},
      conditional: { ...CONTINUE_CONDITIONAL_DEFAULTS, ...(step.conditional || {}) }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── call nested ───
function decompileCallNested(step) {
  const b = {
    id: uid(), type: "call",
    params: {
      mode: step.mode || "simple",
      simple: { ...CALL_SIMPLE_DEFAULTS, ...(step.simple || {}), inputs: step.simple?.inputs || {} },
      output: { ...CALL_OUTPUT_DEFAULTS, ...(step.output || {}), inputs: step.output?.inputs || {} },
      chain: {
        steps: Array.isArray(step.chain?.steps) ? step.chain.steps : [],
        stopOnError: step.chain?.stopOnError !== false
      },
      parallel: {
        calls: Array.isArray(step.parallel?.calls) ? step.parallel.calls : [],
        as: step.parallel?.as || "results",
        failFast: step.parallel?.failFast !== false
      }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── return nested ───
function decompileReturnNested(step) {
  const b = {
    id: uid(), type: "return",
    params: {
      mode: step.mode || "empty",
      empty: {},
      value: { ...RETURN_VALUE_DEFAULTS, ...(step.value || {}) },
      object: { fields: Array.isArray(step.object?.fields) ? step.object.fields : [] },
      conditional: {
        cond: step.conditional?.cond || RETURN_CONDITIONAL_DEFAULTS.cond,
        then: step.conditional?.then
          ? { ...RETURN_VALUE_DEFAULTS, ...step.conditional.then }
          : { valueType: "json", value: {} },
        else: step.conditional?.else
          ? { ...RETURN_VALUE_DEFAULTS, ...step.conditional.else }
          : { valueType: "json", value: {} }
      }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── throw nested ───
function decompileThrowNested(step) {
  const b = {
    id: uid(), type: "throw",
    params: {
      mode: step.mode || "message",
      message: { ...THROW_MESSAGE_DEFAULTS, ...(step.message || {}) },
      structured: {
        ...THROW_STRUCTURED_DEFAULTS, ...(step.structured || {}),
        meta: step.structured?.meta || {}
      },
      preset: {
        ...THROW_PRESET_DEFAULTS, ...(step.preset || {}),
        meta: step.preset?.meta || {}
      }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── try nested ───
function decompileTryNested(step) {
  const isNested = !!(
    (step.simple && typeof step.simple === "object" && "catchAs" in step.simple)
    || (step.withFinally && typeof step.withFinally === "object" && "catchAs" in step.withFinally)
    || (step.multiCatch && typeof step.multiCatch === "object" && Array.isArray(step.multiCatch.catchers))
    || (step.retryCatch && typeof step.retryCatch === "object" && "catchAs" in step.retryCatch)
  );

  let params;
  if (isNested) {
    params = {
      mode: step.mode || "simple",
      simple: { ...TRY_SIMPLE_DEFAULTS, ...(step.simple || {}) },
      withFinally: { ...TRY_WITH_FINALLY_DEFAULTS, ...(step.withFinally || {}) },
      multiCatch: {
        catchers: Array.isArray(step.multiCatch?.catchers) ? step.multiCatch.catchers : []
      },
      retryCatch: { ...TRY_RETRY_CATCH_DEFAULTS, ...(step.retryCatch || {}) }
    };
  } else {
    const catchAs = step.catch?.as || step.catchAs || "error";
    const hasFinally = Array.isArray(step.finally) && step.finally.length > 0;
    params = {
      mode: hasFinally ? "withFinally" : "simple",
      simple: { catchAs },
      withFinally: { catchAs, runFinallyOnSuccess: true },
      multiCatch: { catchers: [] },
      retryCatch: { ...TRY_RETRY_CATCH_DEFAULTS }
    };
  }

  const b = {
    id: uid(), type: "try", params,
    containers: { "do": [], "finally": [], "catch.do": [] },
    enabled: true, note: step.note || "", delay: 0
  };

  if (Array.isArray(step.do)) b.containers["do"] = step.do.map(decompileStep);
  if (Array.isArray(step.finally)) b.containers["finally"] = step.finally.map(decompileStep);
  if (step.catch && Array.isArray(step.catch.do)) {
    b.containers["catch.do"] = step.catch.do.map(decompileStep);
  }
  if (Array.isArray(step.multiCatch?.catchers)) {
    step.multiCatch.catchers.forEach((c, i) => {
      if (Array.isArray(c?.do)) {
        b.containers[`multiCatch.catchers.${i}.do`] = c.do.map(decompileStep);
      }
    });
  }

  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── retry nested ───
function decompileRetryNested(step) {
  const isNested = !!(
    (step.fixed && typeof step.fixed === "object" && "times" in step.fixed)
    || (step.exponential && typeof step.exponential === "object" && "backoff" in step.exponential)
    || (step.custom && typeof step.custom === "object" && Array.isArray(step.custom.delays))
    || (step.until && typeof step.until === "object" && "cond" in step.until)
  );

  let params;
  if (isNested) {
    params = {
      mode: step.mode || "fixed",
      fixed: { ...RETRY_FIXED_DEFAULTS, ...(step.fixed || {}) },
      exponential: { ...RETRY_EXPONENTIAL_DEFAULTS, ...(step.exponential || {}) },
      custom: {
        delays: Array.isArray(step.custom?.delays) ? step.custom.delays : [0, 1000, 2000, 5000, 10000],
        stopOnSuccess: step.custom?.stopOnSuccess !== false
      },
      until: { ...RETRY_UNTIL_DEFAULTS, ...(step.until || {}) },
      retryIf: typeof step.retryIf === "string" ? step.retryIf : "",
      onRetry: []
    };
  } else {
    const times = Number(step.times) || 3;
    const delay = Number(step.delay) || 500;
    const backoff = Number(step.backoff) || 1.5;
    params = {
      mode: "fixed",
      fixed: { times, delay },
      exponential: { times: 5, baseDelay: delay, backoff, maxDelay: 30000, jitter: 0.2 },
      custom: { delays: [0, 1000, 2000, 5000, 10000], stopOnSuccess: true },
      until: { ...RETRY_UNTIL_DEFAULTS },
      retryIf: "",
      onRetry: []
    };
  }

  const b = {
    id: uid(), type: "retry", params,
    containers: { "do": [], "onRetry": [] },
    enabled: true, note: step.note || "", delay: 0
  };

  if (Array.isArray(step.do)) b.containers["do"] = step.do.map(decompileStep);
  if (Array.isArray(step.onRetry)) b.containers["onRetry"] = step.onRetry.map(decompileStep);

  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── navigate nested ───
function decompileNavigateNested(step) {
  const b = {
    id: uid(), type: "navigate",
    params: {
      mode: step.mode || "simple",
      simple: { ...NAVIGATE_SIMPLE_DEFAULTS, ...(step.simple || {}) },
      relative: { ...NAVIGATE_RELATIVE_DEFAULTS, ...(step.relative || {}) },
      history: { ...NAVIGATE_HISTORY_DEFAULTS, ...(step.history || {}) },
      waitAfter: step.waitAfter && typeof step.waitAfter === "object"
        ? JSON.parse(JSON.stringify(step.waitAfter))
        : {
            kind: "none", time: 0, selector: "", state: "visible",
            waitUntil: "load", urlPattern: "", method: "any"
          }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── select nested ───
function decompileSelectNested(step) {
  const b = {
    id: uid(), type: "select",
    params: {
      mode: step.mode || "value",
      value: { ...SELECT_VALUE_DEFAULTS, ...(step.value || {}) },
      label: { ...SELECT_LABEL_DEFAULTS, ...(step.label || {}) },
      optionIndex: { ...SELECT_OPTION_INDEX_DEFAULTS, ...(step.optionIndex || {}) },
      multi: {
        ...SELECT_MULTI_DEFAULTS, ...(step.multi || {}),
        values: Array.isArray(step.multi?.values) ? step.multi.values : []
      }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── check nested ───
function decompileCheckNested(step) {
  const b = {
    id: uid(), type: "check",
    params: {
      mode: step.mode || "simple",
      simple: { ...CHECK_SIMPLE_DEFAULTS, ...(step.simple || {}) },
      group: { checkboxes: Array.isArray(step.group?.checkboxes) ? step.group.checkboxes : [] }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── hover nested ───
function decompileHoverNested(step) {
  const b = {
    id: uid(), type: "hover",
    params: {
      mode: step.mode || "simple",
      simple: { ...HOVER_SIMPLE_DEFAULTS, ...(step.simple || {}) },
      conditional: { ...HOVER_CONDITIONAL_DEFAULTS, ...(step.conditional || {}) },
      sequence: { items: Array.isArray(step.sequence?.items) ? step.sequence.items : [] }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── scroll nested ───
function decompileScrollNested(step) {
  const b = {
    id: uid(), type: "scroll",
    params: {
      mode: step.mode || "element",
      element: { ...SCROLL_ELEMENT_DEFAULTS, ...(step.element || {}) },
      page: { ...SCROLL_PAGE_DEFAULTS, ...(step.page || {}) },
      infinite: { ...SCROLL_INFINITE_DEFAULTS, ...(step.infinite || {}) }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── upload nested ───
function decompileUploadNested(step) {
  const b = {
    id: uid(), type: "upload",
    params: {
      mode: step.mode || "file",
      file: { ...UPLOAD_FILE_DEFAULTS, ...(step.file || {}) },
      multi: {
        ...UPLOAD_MULTI_DEFAULTS, ...(step.multi || {}),
        paths: Array.isArray(step.multi?.paths) ? step.multi.paths : []
      },
      base64: { ...UPLOAD_BASE64_DEFAULTS, ...(step.base64 || {}) }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── screenshot nested ───
function decompileScreenshotNested(step) {
  const b = {
    id: uid(), type: "screenshot",
    params: {
      mode: step.mode || "viewport",
      viewport: { ...SCREENSHOT_VIEWPORT_DEFAULTS, ...(step.viewport || {}) },
      fullpage: { ...SCREENSHOT_FULLPAGE_DEFAULTS, ...(step.fullpage || {}) },
      element: { ...SCREENSHOT_ELEMENT_DEFAULTS, ...(step.element || {}) },
      region: { ...SCREENSHOT_REGION_DEFAULTS, ...(step.region || {}) },
      sequence: { items: Array.isArray(step.sequence?.items) ? step.sequence.items : [] }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── sleep nested ───
function decompileSleepNested(step) {
  const b = {
    id: uid(), type: "sleep",
    params: {
      mode: step.mode || "fixed",
      fixed: { ...SLEEP_FIXED_DEFAULTS, ...(step.fixed || {}) },
      random: { ...SLEEP_RANDOM_DEFAULTS, ...(step.random || {}) },
      until: { ...SLEEP_UNTIL_DEFAULTS, ...(step.until || {}) }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── log nested ───
function decompileLogNested(step) {
  const b = {
    id: uid(), type: "log",
    params: {
      mode: step.mode || "message",
      message: { ...LOG_MESSAGE_DEFAULTS, ...(step.message || {}) },
      structured: {
        ...LOG_STRUCTURED_DEFAULTS, ...(step.structured || {}),
        data: step.structured?.data || {}
      },
      table: {
        ...LOG_TABLE_DEFAULTS, ...(step.table || {}),
        data: Array.isArray(step.table?.data) ? step.table.data : []
      }
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── dialog nested ───
function decompileDialogNested(step) {
  const migrated = migrateDialogFlatToNested(step);
  const b = {
    id: uid(), type: "dialog",
    params: {
      mode: migrated.mode,
      surface: migrated.surface,
      timeout: migrated.timeout,
      as: migrated.as,
      asAction: migrated.asAction,
      defaultValue: migrated.defaultValue,
      notify: JSON.parse(JSON.stringify(migrated.notify)),
      alert: JSON.parse(JSON.stringify(migrated.alert)),
      confirm: JSON.parse(JSON.stringify(migrated.confirm)),
      prompt: JSON.parse(JSON.stringify(migrated.prompt)),
      custom: JSON.parse(JSON.stringify(migrated.custom))
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── legacy set ───
function migrateSetLegacyStep(step) {
  const valueType = detectSetValueType(step.value);
  const b = {
    id: uid(), type: "set",
    params: {
      mode: "value",
      var: step.var || "myVar",
      scope: step.scope === "global" ? "global" : "local",
      valueType, value: step.value,
      transforms: [], assignments: [],
      source: { kind: "json_path", expr: "", index: 0 },
      expr: ""
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── legacy math ───
function migrateMathLegacyStep(step) {
  const b = {
    id: uid(), type: "math",
    params: {
      mode: "basic", var: step.var || "counter",
      op: step.op || "+", value: step.value, output: "same",
      fn: "round", args: [""], left: "", right: "", expr: ""
    },
    containers: {}, enabled: true, note: step.note || "", delay: 0
  };
  for (const f of ADVANCED_FIELDS) {
    if (step[f.key] !== undefined) b.params[f.key] = step[f.key];
    else if (f.default !== undefined) b.params[f.key] = f.default;
  }
  return b;
}

// ─── MAIN decompileStep ───
export function decompileStep(step) {
  if (step.type === "switch") return decompileSwitchToIf(step);
  if (["waitFor", "waitNav", "waitNet", "waitAny"].includes(step.type)) {
    const migrated = decompileWaitToMaster(step);
    if (migrated) return migrated;
  }

  if (step.type === "click") {
    return decompileClickNested(migrateClickFlatToNested(step));
  }
  if (step.type === "input") {
    return decompileInputNested(migrateInputFlatToNested(step));
  }

  if (step.type === "forEach")  return decompileForEachNested(migrateForEachFlatToNested(step));
  if (step.type === "while")    return decompileWhileNested(migrateWhileFlatToNested(step));
  if (step.type === "break")    return decompileBreakNested(migrateBreakFlatToNested(step));
  if (step.type === "continue") return decompileContinueNested(migrateContinueFlatToNested(step));
  if (step.type === "call")     return decompileCallNested(migrateCallFlatToNested(step));
  if (step.type === "return")   return decompileReturnNested(migrateReturnFlatToNested(step));
  if (step.type === "throw")    return decompileThrowNested(migrateThrowFlatToNested(step));
  if (step.type === "try")      return decompileTryNested(step);
  if (step.type === "retry")    return decompileRetryNested(step);

  if (step.type === "navigate")   return decompileNavigateNested(migrateNavigateFlatToNested(step));
  if (step.type === "select")     return decompileSelectNested(migrateSelectFlatToNested(step));
  if (step.type === "check")      return decompileCheckNested(migrateCheckFlatToNested(step));
  if (step.type === "hover")      return decompileHoverNested(migrateHoverFlatToNested(step));
  if (step.type === "scroll")     return decompileScrollNested(migrateScrollFlatToNested(step));
  if (step.type === "upload")     return decompileUploadNested(migrateUploadFlatToNested(step));
  if (step.type === "screenshot") return decompileScreenshotNested(migrateScreenshotFlatToNested(step));
  if (step.type === "sleep")      return decompileSleepNested(migrateSleepFlatToNested(step));
  if (step.type === "log")        return decompileLogNested(migrateLogFlatToNested(step));

  if (step.type === "dialog")     return decompileDialogNested(migrateDialogFlatToNested(step));

  if (step.type === "set" && !step.mode)  return migrateSetLegacyStep(step);
  if (step.type === "math" && !step.mode) return migrateMathLegacyStep(step);

  const def = BLOCK_DEFS[step.type];
  if (!def) throw new Error("Instruction không hỗ trợ trong Designer: " + step.type);

  const b = {
    id: uid(), type: step.type, params: {},
    enabled: true, note: step.note || "", delay: 0
  };
  const containerPaths = (def.containers || []).map(c => c.path);

  for (const k of Object.keys(step)) {
    if (k === "type" || k === "note") continue;
    if (k === "__blockId" || k === "__stepIndex") continue;
    if (containerPaths.some(cp => cp === k || cp.startsWith(cp + "."))) continue;
    if (step.type === "if" && (k === "then" || k === "else")) continue;
    b.params[k] = JSON.parse(JSON.stringify(step[k]));
  }

  for (const f of ADVANCED_FIELDS) {
    if (getNested(b.params, f.key) === undefined && f.default !== undefined) {
      setNested(b.params, f.key, f.default);
    }
  }

  if (step.type === "table") {
    if (!b.params.workbook) b.params.workbook = makeDefaultWorkbook();
    if (!Array.isArray(b.params.readBindings)) b.params.readBindings = [];
    if (!Array.isArray(b.params.writeBindings)) b.params.writeBindings = [];
    if (!b.params.advanced) b.params.advanced = { ...TABLE_ADVANCED_DEFAULTS };
    else b.params.advanced = { ...TABLE_ADVANCED_DEFAULTS, ...b.params.advanced };
    b.params.readBindings = b.params.readBindings.map(rb => ({
      ...READ_BINDING_DEFAULTS, ...rb,
      id: rb.id || ("r-" + Math.random().toString(36).slice(2, 10))
    }));
    b.params.writeBindings = b.params.writeBindings.map(wb => ({
      ...WRITE_BINDING_DEFAULTS, ...wb,
      id: wb.id || ("w-" + Math.random().toString(36).slice(2, 10))
    }));
  }

  if (step.type === "if") migrateIfStepForDesigner(b, step, def);

  if (step.type === "wait") {
    if (!b.params.mode) b.params.mode = "element";
    if (b.params.mode === "any") {
      const sels = Array.isArray(b.params.selectors) ? b.params.selectors : [];
      b.params.selectors = sels.map(s => {
        if (typeof s === "string") return { selector: s, label: s, priority: 0 };
        return {
          selector: s?.selector || "",
          label: s?.label || s?.selector || "",
          priority: Number(s?.priority) || 0
        };
      });
    }
  }

  if (step.type === "set") {
    if (!b.params.mode) b.params.mode = "value";
    if (!Array.isArray(b.params.transforms)) b.params.transforms = [];
    if (!Array.isArray(b.params.assignments)) b.params.assignments = [];
    if (!b.params.source || typeof b.params.source !== "object") {
      b.params.source = { kind: "json_path", expr: "", index: 0 };
    }
  }

  if (step.type === "math") {
    if (!b.params.mode) b.params.mode = "basic";
    if (!Array.isArray(b.params.args)) b.params.args = [""];
  }

  if ((def.containers || []).length > 0) {
    b.containers = b.containers || {};
    for (const c of def.containers) {
      if (c.kind === "list") {
        const items = b.params[c.path] || [];
        const bodyKey = c.itemBodyKey || "do";
        items.forEach((_, i) => {
          const cp = `${c.path}.${i}.${bodyKey}`;
          if (Array.isArray(b.containers[cp])) return;
          const rawArr = getNested(step, cp);
          b.containers[cp] = Array.isArray(rawArr) ? rawArr.map(decompileStep) : [];
        });
      } else {
        if (Array.isArray(b.containers[c.path])) continue;
        const rawArr = getNested(step, c.path);
        b.containers[c.path] = Array.isArray(rawArr) ? rawArr.map(decompileStep) : [];
      }
    }
  }
  return b;
}

// ═══════════════════════════════════════════════════════════
// DECOMPILE SCENARIO (top-level)
// ═══════════════════════════════════════════════════════════
export function decompileScenario(sc) {
  state.meta = {
    id: sc.id || "imported",
    name: sc.name || sc.id || "Imported",
    version: sc.version || "1.0.0",
    description: sc.description || "",
    author: sc.author || "",
    tags: Array.isArray(sc.tags) ? sc.tags.slice() : [],
    inputs: sc.inputs || {}
  };
  state.nameAutoSync = false;
  state.blocks = Array.isArray(sc.steps) ? decompileList(sc.steps) : [];
  clearSelection();
  state.collapsed.clear();
  state.runtimeVars = {};
  state.tableSubtabs.clear();
  state.openBindings.clear();
  state.hasPendingPreview = false;
  state.healthResult = null;
  // Reset undo khi nạp scenario mới
  state.undoStack.length = 0;
  state.redoStack.length = 0;
  state._undoTotalBytes = 0;
  state._lastUndoHash = "";
}

// ═══════════════════════════════════════════════════════════
// ANALYZE VARIABLES (pure, dùng cho vars tab)
// ═══════════════════════════════════════════════════════════
export function analyzeVariables() {
  const declared = new Map();
  const usedSet = new Set();
  const usedInBlocks = new Map();

  const DECL_KEYWORDS = new Set([
    "true", "false", "null", "undefined",
    "if", "else", "return", "for", "while", "row", "nr"
  ]);
  const WHITELIST_FN = new Set([
    "len","upper","lower","trim","split","join","contains","startsWith","endsWith",
    "number","string","bool","round","abs","min","max","now","uuid","json","parseJSON",
    "replace","substr","indexOf","sheet","cell","cellAt","row","col","range","dataRows"
  ]);

  const collectVarRefs = (str, blockId) => {
    if (typeof str !== "string") return;
    const re = /\{\{([\s\S]+?)\}\}/g;
    let m;
    while ((m = re.exec(str)) !== null) {
      const ids = m[1].match(/\b[a-zA-Z_$][a-zA-Z0-9_$]*(?:\.[a-zA-Z_$][a-zA-Z0-9_$]*)*/g) || [];
      for (const id of ids) {
        const base = id.split(".")[0];
        if (DECL_KEYWORDS.has(base) || WHITELIST_FN.has(base)) continue;
        usedSet.add(base);
        if (blockId) {
          if (!usedInBlocks.has(base)) usedInBlocks.set(base, new Set());
          usedInBlocks.get(base).add(blockId);
        }
      }
    }
  };

  const walkParams = (params, blockId) => {
    for (const k of Object.keys(params || {})) {
      const v = params[k];
      if (typeof v === "string") collectVarRefs(v, blockId);
      else if (Array.isArray(v)) {
        v.forEach(x => {
          if (typeof x === "string") collectVarRefs(x, blockId);
          else if (x && typeof x === "object") walkParams(x, blockId);
        });
      } else if (v && typeof v === "object") walkParams(v, blockId);
    }
  };

  const walkBlocks = (arr, scope = "local") => {
    for (const b of arr) {
      // ─── set master ───
      if (b.type === "set") {
        const setMode = b.params.mode || "value";
        const sc = b.params.scope === "global" ? "global" : "local";

        if (setMode === "multi") {
          const list = Array.isArray(b.params.assignments) ? b.params.assignments : [];
          for (const a of list) {
            if (!a || !a.var) continue;
            const aScope = a.scope === "global" ? "global" : sc;
            const vt = a.valueType || "string";
            declared.set(a.var, {
              kind: "assign",
              type: vt === "number" ? "number"
                : vt === "boolean" ? "boolean"
                : vt === "null" ? "null"
                : vt === "json" ? "object" : "any",
              source: { blockId: b.id, summary: `multi · ${vt}` },
              scope: aScope
            });
          }
        } else if (b.params.var) {
          const vt = b.params.valueType || "string";
          declared.set(b.params.var, {
            kind: "assign",
            type: vt === "number" ? "number"
              : vt === "boolean" ? "boolean"
              : vt === "null" ? "null"
              : vt === "json" ? "object" : "any",
            source: { blockId: b.id, summary: `set/${setMode}` },
            scope: sc
          });
        }
      }
      // ─── math master ───
      else if (b.type === "math") {
        const mathMode = b.params.mode || "basic";
        if (b.params.var && !declared.has(b.params.var)) {
          declared.set(b.params.var, {
            kind: "assign",
            type: mathMode === "compare" ? "boolean" : "number",
            source: { blockId: b.id, summary: `math/${mathMode}` },
            scope: "local"
          });
        }
      }
      // ─── extract / table ───
      else if (b.type === "extract" && b.params.as) {
        declared.set(b.params.as, {
          kind: "extract",
          type: b.params.multi ? "array" : "string",
          source: { blockId: b.id, summary: `từ ${b.params.selector || "?"}` },
          scope: "local"
        });
      } else if (b.type === "table" && b.params.as) {
        declared.set(b.params.as, {
          kind: "extract",
          type: "workbook",
          source: {
            blockId: b.id,
            summary: `bảng tính ${countSheets(b.params.workbook)} sheet`
          },
          scope: "local"
        });
      }
      // ─── screenshot master ───
      else if (b.type === "screenshot") {
        const mode = b.params.mode || "viewport";
        if (mode === "viewport" && b.params.viewport?.as) {
          declared.set(b.params.viewport.as, {
            kind: "extract", type: "string",
            source: { blockId: b.id, summary: "screenshot/viewport (data URL)" },
            scope: "local"
          });
        } else if (mode === "fullpage" && b.params.fullpage?.as) {
          declared.set(b.params.fullpage.as, {
            kind: "extract", type: "string",
            source: { blockId: b.id, summary: "screenshot/fullpage (data URL)" },
            scope: "local"
          });
        } else if (mode === "element" && b.params.element?.as) {
          declared.set(b.params.element.as, {
            kind: "extract", type: "string",
            source: { blockId: b.id, summary: "screenshot/element (data URL)" },
            scope: "local"
          });
        } else if (mode === "region" && b.params.region?.as) {
          declared.set(b.params.region.as, {
            kind: "extract", type: "string",
            source: { blockId: b.id, summary: "screenshot/region (data URL)" },
            scope: "local"
          });
        } else if (mode === "sequence") {
          const items = Array.isArray(b.params.sequence?.items) ? b.params.sequence.items : [];
          for (const it of items) {
            if (it?.as) {
              declared.set(it.as, {
                kind: "extract", type: "string",
                source: { blockId: b.id, summary: `screenshot/sequence → ${it.selector || "?"}` },
                scope: "local"
              });
            }
          }
        }
      }
      // ─── dialog master ───
      else if (b.type === "dialog") {
        const mode = b.params.mode || "alert";
        const asName = b.params.as || "dialogResult";
        const asActionName = b.params.asAction || "dialogAction";

        let resultType = "any";
        if (mode === "alert" || mode === "confirm") resultType = "boolean";
        else if (mode === "prompt") resultType = "string";
        else if (mode === "custom") resultType = "object";
        else if (mode === "notify") resultType = "undefined";

        if (asName) {
          declared.set(asName, {
            kind: "extract", type: resultType,
            source: { blockId: b.id, summary: `dialog/${mode} kết quả` },
            scope: "local"
          });
        }
        if (mode === "custom" && asActionName && asActionName !== asName) {
          declared.set(asActionName, {
            kind: "extract", type: "string",
            source: { blockId: b.id, summary: "dialog/custom button id" },
            scope: "local"
          });
        }
      }
      // ─── forEach ───
      else if (b.type === "forEach") {
        const mode = b.params.mode || "array";
        let as = "", indexAs = "";
        if (mode === "array") { as = b.params.array?.as || "item"; indexAs = b.params.array?.indexAs || ""; }
        else if (mode === "object") { as = b.params.object?.valueAs || "value"; indexAs = b.params.object?.keyAs || "key"; }
        else if (mode === "range") { as = b.params.range?.as || "i"; }
        else if (mode === "times") { as = b.params.times?.as || "n"; }

        if (as && !declared.has(as)) {
          declared.set(as, {
            kind: "loop",
            type: mode === "range" || mode === "times" ? "number" : "any",
            source: { blockId: b.id, summary: `forEach/${mode}` },
            scope: "loop"
          });
        }
        if (indexAs && !declared.has(indexAs)) {
          declared.set(indexAs, {
            kind: "loop", type: "number",
            source: { blockId: b.id, summary: `index của ${as}` },
            scope: "loop"
          });
        }
        if (!declared.has("$index")) {
          declared.set("$index", {
            kind: "loop", type: "number",
            source: { blockId: b.id, summary: "index (built-in)" },
            scope: "loop"
          });
        }
      }
      // ─── call ───
      else if (b.type === "call") {
        const mode = b.params.mode || "simple";
        if (mode === "output" && b.params.output?.as) {
          declared.set(b.params.output.as, {
            kind: "extract", type: "any",
            source: { blockId: b.id, summary: `call/output → ${b.params.output.scenario || "?"}` },
            scope: "local"
          });
        } else if (mode === "chain") {
          const steps = Array.isArray(b.params.chain?.steps) ? b.params.chain.steps : [];
          for (const st of steps) {
            if (st?.as) {
              declared.set(st.as, {
                kind: "extract", type: "any",
                source: { blockId: b.id, summary: `call/chain → ${st.scenario || "?"}` },
                scope: "local"
              });
            }
          }
        } else if (mode === "parallel" && b.params.parallel?.as) {
          declared.set(b.params.parallel.as, {
            kind: "extract", type: "array",
            source: {
              blockId: b.id,
              summary: `call/parallel (${b.params.parallel.calls?.length || 0} calls)`
            },
            scope: "local"
          });
        }
      }
      // ─── try variants ───
      else if (b.type === "try") {
        const mode = b.params.mode || "simple";
        if (mode === "simple" && b.params.simple?.catchAs) {
          declared.set(b.params.simple.catchAs, {
            kind: "error", type: "Error",
            source: { blockId: b.id, summary: "try/catch" },
            scope: "catch"
          });
        } else if (mode === "withFinally" && b.params.withFinally?.catchAs) {
          declared.set(b.params.withFinally.catchAs, {
            kind: "error", type: "Error",
            source: { blockId: b.id, summary: "try/withFinally" },
            scope: "catch"
          });
        } else if (mode === "multiCatch") {
          const catchers = Array.isArray(b.params.multiCatch?.catchers) ? b.params.multiCatch.catchers : [];
          catchers.forEach(c => {
            if (c?.as) {
              declared.set(c.as, {
                kind: "error", type: "Error",
                source: { blockId: b.id, summary: `try/multiCatch[${c.matchCode || "*"}]` },
                scope: "catch"
              });
            }
          });
        } else if (mode === "retryCatch" && b.params.retryCatch?.catchAs) {
          declared.set(b.params.retryCatch.catchAs, {
            kind: "error", type: "Error",
            source: { blockId: b.id, summary: "try/retryCatch" },
            scope: "catch"
          });
        }
      }
      // ─── wait/any ───
      else if (b.type === "wait" && b.params.mode === "any" && b.params.as) {
        declared.set(b.params.as, {
          kind: "extract", type: "string",
          source: { blockId: b.id, summary: "wait/any selector" },
          scope: "local"
        });
        if (b.params.asLabel && !declared.has(b.params.asLabel)) {
          declared.set(b.params.asLabel, {
            kind: "extract", type: "string",
            source: { blockId: b.id, summary: "wait/any label" },
            scope: "local"
          });
        }
      } else if (b.type === "waitAny" && b.params.as) {
        declared.set(b.params.as, {
          kind: "extract", type: "string",
          source: { blockId: b.id, summary: "waitAny selector" },
          scope: "local"
        });
        if (b.params.asLabel && !declared.has(b.params.asLabel)) {
          declared.set(b.params.asLabel, {
            kind: "extract", type: "string",
            source: { blockId: b.id, summary: "waitAny label" },
            scope: "local"
          });
        }
      }

      // Table read bindings
      if (b.type === "table" && Array.isArray(b.params.readBindings)) {
        for (const rb of b.params.readBindings) {
          if (rb.as) {
            declared.set(rb.as, {
              kind: "extract",
              type: (rb.mode === "dataRows" || rb.mode === "all") ? "array" : "any",
              source: { blockId: b.id, summary: `read ${rb.name || rb.as}` },
              scope: "local"
            });
          }
        }
      }

      walkParams(b.params, b.id);
      if (b.containers) {
        for (const cp of Object.keys(b.containers)) {
          walkBlocks(b.containers[cp], cp.includes("catch") ? "catch" : "local");
        }
      }
    }
  };
  walkBlocks(state.blocks, "local");

  for (const k of Object.keys(state.meta.inputs || {})) {
    if (!declared.has(k)) {
      declared.set(k, {
        kind: "input",
        type: typeof state.meta.inputs[k],
        source: { blockId: null, summary: "từ Inputs" },
        scope: "global"
      });
    }
  }

  const orphans = [];
  for (const name of usedSet) {
    if (DECL_KEYWORDS.has(name) || WHITELIST_FN.has(name)) continue;
    if (!declared.has(name)) {
      orphans.push({ name, blocks: [...(usedInBlocks.get(name) || [])] });
    }
  }

  const shadowed = [];
  const globalVars = new Map();
  for (const [name, info] of declared) {
    if (info.scope === "global") globalVars.set(name, info);
  }
  for (const [name, info] of declared) {
    if (info.scope === "local" && globalVars.has(name)) {
      shadowed.push({
        name,
        globalBlock: globalVars.get(name).source.blockId,
        localBlock: info.source.blockId
      });
    }
  }

  const total = declared.size;
  const used = [...declared.keys()].filter(k => usedSet.has(k)).length;
  const unused = total - used;
  const extracted = [...declared.values()].filter(v => v.kind === "extract").length;

  return {
    declared, usedSet, usedInBlocks, orphans, shadowed,
    total, used, unused, extracted,
    orphanCount: orphans.length
  };
}

export function inferVarType(name, info, runtimeVal) {
  if (runtimeVal && runtimeVal.type) return runtimeVal.type;
  if (info && info.type && info.type !== "any") return info.type;
  if (name === "$index") return "number";
  return "any";
}