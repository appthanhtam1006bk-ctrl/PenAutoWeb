#!/usr/bin/env node
// ============================================================
// PenAutoWeb — tool: check-imports (S1/P0)
// Xác nhận MỌI import tương đối (./ ../) trong src/ · tests/ · tools/
// trỏ tới file có thật. Bắt lỗi path gãy sau khi tách/nhập file.
// ============================================================
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SCAN = ['src', 'tests', 'tools'];

function walk(dir, out = []) {
  let entries = [];
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(js|mjs)$/.test(e.name)) out.push(p);
  }
  return out;
}

const files = SCAN.flatMap(d => walk(join(ROOT, d)));
const broken = [];
for (const f of files) {
  const t = readFileSync(f, 'utf8');
  for (const line of t.split(/\r?\n/)) {
    if (line.trim().startsWith('//')) continue;
    const m = line.match(/(?:from|import)\s*['"](\.[^'"]+)['"]/);
    if (!m) continue;
    const spec = m[1];
    const base = resolve(dirname(f), spec);
    const cands = [base, base + '.js', base + '.mjs', join(base, 'index.js')];
    if (!cands.some(existsSync)) broken.push(`${relative(ROOT, f)} -> ${spec}`);
  }
}

if (broken.length === 0) {
  console.log(`[check-imports] OK — ${files.length} file, mọi import tương đối resolve được.`);
  process.exit(0);
}
console.error(`[check-imports] FAIL — ${broken.length} import gãy:`);
for (const b of broken) console.error('  · ' + b);
process.exit(1);
