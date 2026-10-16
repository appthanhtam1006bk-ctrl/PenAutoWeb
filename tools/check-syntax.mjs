#!/usr/bin/env node
// ============================================================
// PenAutoWeb — tool: check-syntax (S1/P0)
// Chạy `node --check` cho MỌI file .js/.mjs trong src/ · tests/ · tools/.
// Exit 0 nếu toàn bộ hợp lệ; exit 1 nếu có file lỗi cú pháp.
// Zero-dependency — chỉ dùng Node built-in.
// ============================================================
import { readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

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
const bad = [];
for (const f of files) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (err) {
    bad.push({ f: relative(ROOT, f), msg: String(err.stderr || err.message).split('\n').slice(0, 3).join(' ') });
  }
}

if (bad.length === 0) {
  console.log(`[check-syntax] OK — ${files.length} file .js/.mjs hợp lệ.`);
  process.exit(0);
}
console.error(`[check-syntax] FAIL — ${bad.length}/${files.length} file lỗi:`);
for (const b of bad) console.error(`  · ${b.f}\n      ${b.msg}`);
process.exit(1);
