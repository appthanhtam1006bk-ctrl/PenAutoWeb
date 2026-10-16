// ============================================================
// PenAutoWeb — Designer: analyzeVariables (pure, cho tab Biến) ⭐ v3.47.0
//   Tách khỏi designer.core.js; re-export qua designer.core để giữ API.
// ============================================================

import { state } from "./designer.state.js";
import { countSheets } from "./workbookHelpers.js";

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
