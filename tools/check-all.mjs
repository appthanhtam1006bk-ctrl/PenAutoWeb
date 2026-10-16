#!/usr/bin/env node
// ============================================================
// PenAutoWeb — tool: check-all (S1/P0)
// Chạy toàn bộ cổng kiểm tra tĩnh (gate).
//   gate : check-syntax · check-imports · check-cycles · check-limits ·
//          check-logging · check-headers(--strict) · check-war · version check
// Exit 1 nếu bất kỳ gate nào fail.
// ============================================================
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
// [tool, args] — gate chặn (exit 1 khi fail); info chỉ báo cáo.
const GATES = [
  ['check-syntax.mjs', []],
  ['check-imports.mjs', []],
  ['check-cycles.mjs', []],
  ['check-limits.mjs', []],
  ['check-logging.mjs', []],
  ['check-headers.mjs', ['--strict']],
  ['check-war.mjs', []],
  ['version.mjs', ['check']],
];
const INFO = [];

let failed = 0;
for (const [tool, args] of [...GATES, ...INFO]) {
  const p = join(ROOT, 'tools', tool);
  try {
    const out = execFileSync(process.execPath, [p, ...args], { stdio: 'pipe' });
    process.stdout.write(out);
  } catch (err) {
    const gate = GATES.some(([t]) => t === tool);
    process.stdout.write(err.stdout || '');
    process.stderr.write(err.stderr || '');
    if (gate) failed++;
  }
}
if (failed === 0) { console.log('\n[check-all] PASS — mọi cổng kiểm tra tĩnh xanh.'); process.exit(0); }
console.error(`\n[check-all] FAIL — ${failed} cổng kiểm tra thất bại.`);
process.exit(1);
