#!/usr/bin/env node
// ============================================================
// PenAutoWeb — tool: check-cycles (S1/P0)
// Dựng đồ thị import nội bộ (src/**/*.js) và kiểm tra KHÔNG có vòng
// (strongly-connected component có > 1 node). Bắt buộc DAG 1 chiều.
// Exit 0 nếu 0 vòng; exit 1 nếu phát hiện vòng.
// ============================================================
import { readdirSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SRC = join(ROOT, 'src');

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}
const { readFileSync } = await import('node:fs');
const files = walk(SRC);
const graph = new Map();
for (const f of files) {
  const t = readFileSync(f, 'utf8');
  const deps = [];
  for (const m of t.matchAll(/(?:import\s*(?:[\s\S]*?)\s*from\s*|import\s*)['"](\.[^'"]+)['"]/g)) {
    deps.push(resolve(dirname(f), m[1]));
  }
  graph.set(resolve(f), deps);
}

let idx = 0; const st = [], on = new Set(), I = new Map(), L = new Map(), comps = [];
function sc(v) {
  I.set(v, idx); L.set(v, idx); idx++; st.push(v); on.add(v);
  for (const w of (graph.get(v) || [])) {
    if (!graph.has(w)) continue;
    if (!I.has(w)) { sc(w); L.set(v, Math.min(L.get(v), L.get(w))); }
    else if (on.has(w)) L.set(v, Math.min(L.get(v), I.get(w)));
  }
  if (L.get(v) === I.get(v)) { const c = []; let w; do { w = st.pop(); on.delete(w); c.push(w); } while (w !== v); comps.push(c); }
}
for (const v of graph.keys()) if (!I.has(v)) sc(v);

const cycles = comps.filter(c => c.length > 1);
if (cycles.length === 0) {
  console.log(`[check-cycles] OK — ${graph.size} module src, 0 vòng import.`);
  process.exit(0);
}
console.error(`[check-cycles] FAIL — ${cycles.length} vòng import:`);
for (const c of cycles) console.error('  · ' + c.map(x => relative(ROOT, x)).join(' <-> '));
process.exit(1);
