#!/usr/bin/env node
// ============================================================
// PenAutoWeb — tool: check-logging (S3)
// RATCHET: chặn phát sinh `console.*` MỚI trong src/ (không rewrite code).
//   · Đối chiếu số console.* mỗi file với tools/logging-allowlist.json.
//   · File vượt allowlist (hoặc file mới dùng console) => FAIL.
//   · Cập nhật allowlist: `node tools/check-logging.mjs --update`
//   · empty-catch chỉ báo (informational) — là pattern best-effort hợp lệ.
// ============================================================
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SRC = join(ROOT, 'src');
const ALLOW = join(ROOT, 'tools', 'logging-allowlist.json');
const RE = /console\.(log|debug|info|warn|error|trace)\b/g;

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}

const files = walk(SRC);
const counts = {};
let emptyCatch = 0;
for (const f of files) {
  const rel = relative(ROOT, f).replace(/\\/g, '/');
  const t = readFileSync(f, 'utf8');
  const n = (t.match(RE) || []).length;
  if (n) counts[rel] = n;
  for (const line of t.split(/\r?\n/)) if (/catch\s*(?:\([^)]*\))?\s*\{\s*\}/.test(line)) emptyCatch++;
}

if (process.argv.includes('--update')) {
  const sorted = Object.fromEntries(Object.keys(counts).sort().map(k => [k, counts[k]]));
  writeFileSync(ALLOW, JSON.stringify(sorted, null, 2) + '\n');
  console.log(`[check-logging] allowlist cập nhật: ${Object.keys(sorted).length} file, ${Object.values(sorted).reduce((a, b) => a + b, 0)} console.*`);
  process.exit(0);
}

const allow = existsSync(ALLOW) ? JSON.parse(readFileSync(ALLOW, 'utf8')) : {};
const over = [];
for (const [f, c] of Object.entries(counts)) {
  const a = allow[f] || 0;
  if (c > a) over.push(`${f}: ${c} > allow ${a}`);
}
const total = Object.values(counts).reduce((a, b) => a + b, 0);
console.log(`[check-logging] src console.*: ${total} occ / ${Object.keys(counts).length} file · allowlist ${Object.keys(allow).length} file · empty-catch(info) ${emptyCatch}`);

if (over.length === 0) { console.log('[check-logging] OK — không phát sinh console.* mới.'); process.exit(0); }
console.error(`[check-logging] FAIL — ${over.length} file vượt allowlist (console.* mới):`);
for (const o of over) console.error('  · ' + o);
console.error('  → Dùng logger.* thay thế, hoặc chạy: node tools/check-logging.mjs --update (nếu có lý do).');
process.exit(1);
