#!/usr/bin/env node
// ============================================================
// PenAutoWeb — tool: check-headers (S2/P1)
// Mỗi file src/**/*.js phải mở đầu bằng block comment (// ...) mô tả module.
// Mặc định KHÔNG chặn (informational) — dùng `--strict` để làm gate.
// ============================================================
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SRC = join(ROOT, 'src');
const STRICT = process.argv.includes('--strict');

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}

const files = walk(SRC);
const missing = [];
for (const f of files) {
  const first = readFileSync(f, 'utf8').split(/\r?\n/).find(l => l.trim() !== '') || '';
  if (!first.trim().startsWith('//')) missing.push(relative(ROOT, f));
}

if (missing.length === 0) {
  console.log(`[check-headers] OK — ${files.length} file đều có header comment.`);
  process.exit(0);
}
console.log(`[check-headers] ${STRICT ? 'FAIL' : 'WARN'} — ${missing.length}/${files.length} file thiếu header comment:`);
for (const m of missing) console.log('  · ' + m);
process.exit(STRICT ? 1 : 0);
