#!/usr/bin/env node
// ============================================================
// PenAutoWeb — tool: check-war
// web_accessible_resources (WAR) giữ TỐI THIỂU: chỉ những resource
// THỰC SỰ cần cho web page/content script (không phải extension page,
// content script khai báo, hay file executeScript — chúng KHÔNG cần WAR).
//   node tools/check-war.mjs          → kiểm tra (gate)
//   node tools/check-war.mjs --write  → ghi danh sách tối thiểu vào manifest
//
// Xác nhận bằng Chromium thật (tools/smoke-chrome.mjs):
//   · content script (khai báo) — không cần WAR
//   · Designer/Sheet/ext page   — không cần WAR (module graph nạp bình thường)
//   · executeScript(files)      — không cần WAR
//   · offscreen.html            — giữ lại (API offscreen; an toàn)
// ============================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const MANIFEST = join(ROOT, 'manifest.json');
const WRITE = process.argv.includes('--write');

// Danh sách TỐI THIỂU đã xác nhận cần WAR (giữ ngắn, có chủ đích).
const REQUIRED = ['src/platform/chrome/offscreen.html'];

const manifestText = readFileSync(MANIFEST, 'utf8');
const manifest = JSON.parse(manifestText);
const current = (manifest.web_accessible_resources?.[0]?.resources) || [];

const sorted = (a) => [...a].sort();
const missing = REQUIRED.filter((f) => !current.includes(f));
const extra = current.filter((f) => !REQUIRED.includes(f));
const absent = REQUIRED.filter((f) => !existsSync(join(ROOT, f)));

if (WRITE) {
  const body = REQUIRED.map((r) => `      ${JSON.stringify(r)}`).join(',\n');
  const re = /(\n\s*"resources":\s*\[)[\s\S]*?(\]\s*,\s*\n\s*"matches")/;
  if (!re.test(manifestText)) {
    console.error('[check-war] FAIL — không tìm thấy khối "resources" trong manifest.json.');
    process.exit(1);
  }
  writeFileSync(MANIFEST, manifestText.replace(re, `$1\n${body}\n    $2`));
  console.log(`[check-war] WROTE — WAR: ${current.length} → ${REQUIRED.length} mục (tối thiểu).`);
  process.exit(0);
}

if (missing.length === 0 && extra.length === 0 && absent.length === 0 && sorted(current).join() === sorted(REQUIRED).join()) {
  console.log(`[check-war] OK — WAR tối thiểu (${REQUIRED.length} mục, đã xác nhận cần thiết).`);
  process.exit(0);
}
console.error('[check-war] FAIL — web_accessible_resources không khớp danh sách TỐI THIỂU:');
for (const m of missing) console.error('  · thiếu: ' + m);
for (const e of extra) console.error('  · dư (không cần WAR): ' + e);
for (const a of absent) console.error('  · không tồn tại trên đĩa: ' + a);
console.error('  → chạy: node tools/check-war.mjs --write');
process.exit(1);
