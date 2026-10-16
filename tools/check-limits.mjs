#!/usr/bin/env node
// ============================================================
// PenAutoWeb — tool: check-limits (S3)
// Hợp đồng LIMITS: shared/constants.js phải export LIMITS = Object.freeze({...})
// với đủ số khóa và các khóa bound bắt buộc (mọi buffer/cache/queue đều bound).
// ============================================================
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const FILE = join(ROOT, 'src', 'shared', 'constants.js');
const MIN_KEYS = 30;
const REQUIRED = ['LOG_BUF_SIZE', 'CHECKPOINT_LRU', 'FLOW_HISTORY_LRU', 'MAX_NESTED_DEPTH', 'XLSX_MEM_CAP_BYTES'];

const t = readFileSync(FILE, 'utf8');
const m = t.match(/export const LIMITS\s*=\s*Object\.freeze\(\{([\s\S]*?)\n\}\)/);
const fail = [];
if (!m) fail.push('không tìm thấy `export const LIMITS = Object.freeze({...})`');
let keys = [];
if (m) {
  keys = [...m[1].matchAll(/^\s{2}([A-Z_][A-Z0-9_]*)\s*:/gm)].map(x => x[1]);
  if (keys.length < MIN_KEYS) fail.push(`chỉ có ${keys.length} khóa (< ${MIN_KEYS})`);
  for (const r of REQUIRED) if (!keys.includes(r)) fail.push(`thiếu khóa bắt buộc: ${r}`);
}

if (fail.length === 0) {
  console.log(`[check-limits] OK — LIMITS frozen, ${keys.length} khóa, đủ khóa bound bắt buộc.`);
  process.exit(0);
}
console.error('[check-limits] FAIL:');
for (const f of fail) console.error('  · ' + f);
process.exit(1);
