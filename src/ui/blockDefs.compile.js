// ============================================================
// PenAutoWeb — BlockDefs · Factory + Compile
// ⭐ v3.20.1 (P5) — tách từ src/ui/blockDefs.js.
//   createBlock / compileBlock / compileScenario.
//   (decompile* đã chuyển sang designer.core.js — v3.49.0)
//   · src/ui/blockDefs.js facade re-export → importer không đổi.
// ============================================================

import { makeId, setNested } from "./blockDefs.helpers.js";
import { ADVANCED_FIELDS, BLOCK_DEFS, BREAK_DEFAULTS, CALL_DEFAULTS, CHECK_DEFAULTS, CLICK_DEFAULTS, CONTINUE_DEFAULTS, DIALOG_DEFAULTS, FOREACH_DEFAULTS, HOVER_DEFAULTS, IF_DEFAULTS, INPUT_DEFAULTS, LOG_DEFAULTS, MATH_DEFAULTS, NAVIGATE_DEFAULTS, RETRY_DEFAULTS, RETURN_DEFAULTS, SCREENSHOT_DEFAULTS, SCROLL_DEFAULTS, SELECT_DEFAULTS, SET_DEFAULTS, SLEEP_DEFAULTS, TABLE_ADVANCED_DEFAULTS, THROW_DEFAULTS, TRY_DEFAULTS, UPLOAD_DEFAULTS, WAIT_DEFAULTS, WHILE_DEFAULTS } from "./blockDefs.defaults.js";
import { makeDefaultWorkbook } from "./workbookHelpers.js";

// ============================================================
// FACTORY — BLOCK
// ============================================================
export function createBlock(type) {
  const def = BLOCK_DEFS[type];
  if (!def) throw new Error("Block type không hỗ trợ: " + type);

  const block = { id: "b-" + Math.random().toString(36).slice(2, 10), type, params: {} };

  for (const f of [...(def.fields || []), ...ADVANCED_FIELDS]) {
    if (f.default !== undefined) setNested(block.params, f.key, f.default);
  }

  if (type === "table") {
    block.params.workbook = makeDefaultWorkbook();
    block.params.readBindings = [];
    block.params.writeBindings = [];
    block.params.advanced = { ...TABLE_ADVANCED_DEFAULTS };
  }

  if (type === "click") Object.assign(block.params, JSON.parse(JSON.stringify(CLICK_DEFAULTS)));
  if (type === "input") Object.assign(block.params, JSON.parse(JSON.stringify(INPUT_DEFAULTS)));

  if (type === "extract") block.params.extractBindings = [];

  if (type === "if") {
    block.params.condMode = IF_DEFAULTS.condMode;
    block.params.cond = IF_DEFAULTS.cond;
    block.params.condVisual = { logic: "and", rows: [] };
    block.params.condPreset = { type: "", params: {} };
    block.params.branches = [{ id: makeId("br"), cond: "true" }];
    block.containers = block.containers || {};
    block.containers["branches.0.do"] = [];
    block.containers["default"] = [];
  }

  if (type === "wait") {
    Object.assign(block.params, JSON.parse(JSON.stringify(WAIT_DEFAULTS)));
    block.params.selectors = [];
  }

  if (type === "set") Object.assign(block.params, JSON.parse(JSON.stringify(SET_DEFAULTS)));
  if (type === "math") Object.assign(block.params, JSON.parse(JSON.stringify(MATH_DEFAULTS)));

  // ⭐ v3.15.0 — 9 master
  if (type === "forEach") Object.assign(block.params, JSON.parse(JSON.stringify(FOREACH_DEFAULTS)));
  if (type === "while")   Object.assign(block.params, JSON.parse(JSON.stringify(WHILE_DEFAULTS)));
  if (type === "break")   Object.assign(block.params, JSON.parse(JSON.stringify(BREAK_DEFAULTS)));
  if (type === "continue") Object.assign(block.params, JSON.parse(JSON.stringify(CONTINUE_DEFAULTS)));
  if (type === "call")    Object.assign(block.params, JSON.parse(JSON.stringify(CALL_DEFAULTS)));
  if (type === "return")  Object.assign(block.params, JSON.parse(JSON.stringify(RETURN_DEFAULTS)));
  if (type === "throw")   Object.assign(block.params, JSON.parse(JSON.stringify(THROW_DEFAULTS)));

  if (type === "try") {
    Object.assign(block.params, JSON.parse(JSON.stringify(TRY_DEFAULTS)));
    block.containers = block.containers || {};
    block.containers["do"] = [];
    block.containers["finally"] = [];
    block.containers["catch.do"] = [];
  }

  if (type === "retry") {
    Object.assign(block.params, JSON.parse(JSON.stringify(RETRY_DEFAULTS)));
    block.containers = block.containers || {};
    block.containers["do"] = [];
    block.containers["onRetry"] = [];
  }

  // ⭐ v3.16.0 — 9 action cuối
  if (type === "navigate")   Object.assign(block.params, JSON.parse(JSON.stringify(NAVIGATE_DEFAULTS)));
  if (type === "select")     Object.assign(block.params, JSON.parse(JSON.stringify(SELECT_DEFAULTS)));
  if (type === "check")      Object.assign(block.params, JSON.parse(JSON.stringify(CHECK_DEFAULTS)));
  if (type === "hover")      Object.assign(block.params, JSON.parse(JSON.stringify(HOVER_DEFAULTS)));
  if (type === "scroll")     Object.assign(block.params, JSON.parse(JSON.stringify(SCROLL_DEFAULTS)));
  if (type === "upload")     Object.assign(block.params, JSON.parse(JSON.stringify(UPLOAD_DEFAULTS)));
  if (type === "screenshot") Object.assign(block.params, JSON.parse(JSON.stringify(SCREENSHOT_DEFAULTS)));
  if (type === "sleep")      Object.assign(block.params, JSON.parse(JSON.stringify(SLEEP_DEFAULTS)));
  if (type === "log")        Object.assign(block.params, JSON.parse(JSON.stringify(LOG_DEFAULTS)));

  // ⭐ v3.17.0 — dialog master
  if (type === "dialog") Object.assign(block.params, JSON.parse(JSON.stringify(DIALOG_DEFAULTS)));

  if (def.containers) {
    block.containers = block.containers || {};
    for (const c of def.containers) {
      if (c.kind === "list") continue;
      if (!block.containers[c.path]) block.containers[c.path] = [];
    }
  }

  return block;
}

// ============================================================
// COMPILE / DECOMPILE
// ============================================================
function setPath(obj, path, value) {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (typeof cur[parts[i]] !== "object" || cur[parts[i]] === null) cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}

function deepClone(v) {
  return v == null || typeof v !== "object" ? v : JSON.parse(JSON.stringify(v));
}

export function compileBlock(b) {
  const step = { type: b.type };
  for (const k of Object.keys(b.params || {})) {
    if (k === "workbook" && b.params[k] && Array.isArray(b.params[k].sheets)) {
      step[k] = {
        ...deepClone(b.params[k]),
        sheets: b.params[k].sheets.filter(s => !s.isDoc)
      };
      continue;
    }
    step[k] = deepClone(b.params[k]);
  }
  if (b.containers) {
    for (const path of Object.keys(b.containers)) {
      setPath(step, path, (b.containers[path] || []).map(compileBlock));
    }
  }
  return step;
}

export function compileScenario(meta, blocks) {
  return {
    $schema: "penautoweb/1.0", tool: "PenAutoWeb",
    id: meta.id, name: meta.name,
    version: meta.version || "1.0.0",
    inputs: meta.inputs || {},
    steps: blocks.map(compileBlock)
  };
}
