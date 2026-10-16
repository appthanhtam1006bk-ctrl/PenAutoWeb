#!/usr/bin/env node
// ============================================================
// PenAutoWeb — tool: check-types (RATCHET)
// Chạy TypeScript `tsc --noEmit`; đảm bảo số lỗi type KHÔNG TĂNG so với
// baseline (tools/typecheck-baseline.json). Không cần sửa hết ~800 lỗi JSDoc
// ngay — chỉ chặn phát sinh lỗi MỚI.
//   node tools/check-types.mjs
// Nếu chưa cài TypeScript (chưa `npm install`) → SKIP (exit 0).
// ============================================================
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const TSC = join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc');
const BASE_FILE = join(ROOT, 'tools', 'typecheck-baseline.json');
const UPDATE = process.argv.includes('--update');

if (!existsSync(TSC)) {
  console.log('[check-types] SKIP — chưa cài TypeScript (chạy `npm install`).');
  process.exit(0);
}

let out = '';
try {
  out = execFileSync(process.execPath,
    [TSC, '--noEmit', '-p', 'tsconfig.json', '--pretty', 'false'],
    { encoding: 'utf8', maxBuffer: 1 << 30, cwd: ROOT });
} catch (e) {
  out = (e.stdout || '') + (e.stderr || '');
}
const count = (out.match(/error TS\d+/g) || []).length;

if (UPDATE) {
  const next = { errors: count, _note: 'Ratchet typecheck — chỉ giảm, không tăng. Chạy `node tools/check-types.mjs --update` khi có lý do.' };
  execFileSync(process.execPath, ['-e', 'require("fs").writeFileSync(process.argv[1], JSON.stringify(JSON.parse(process.argv[2]),null,2)+"\\n")', BASE_FILE, JSON.stringify(next)], { cwd: ROOT });
  console.log(`[check-types] WROTE baseline = ${count}`);
  process.exit(0);
}

const baseline = JSON.parse(readFileSync(BASE_FILE, 'utf8')).errors;
if (count <= baseline) {
  const delta = baseline - count;
  console.log(`[check-types] OK — ${count} lỗi JSDoc (baseline ${baseline}${delta > 0 ? `, giảm ${delta}` : ''}).`);
  process.exit(0);
}
console.error(`[check-types] FAIL — số lỗi type TĂNG: ${count} > baseline ${baseline} (+${count - baseline}).`);
console.error('  → sửa lỗi type mới, hoặc `node tools/check-types.mjs --update` nếu có lý do chính đáng.');
process.exit(1);
