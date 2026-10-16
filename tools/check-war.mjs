#!/usr/bin/env node
// ============================================================
// PenAutoWeb — tool: check-war
// web_accessible_resources (WAR) giữ TỐI THIỂU. Với kiến trúc hiện tại,
// KHÔNG luồng nào cần WAR (đã xác nhận trên Chromium thật — tools/smoke-chrome):
//   · content script (khai báo)         — không cần WAR
//   · extension page (Designer/Sheet)   — không cần WAR (module graph nạp OK)
//   · chrome.scripting.executeScript    — không cần WAR
//   · offscreen.createDocument          — không cần WAR
//   · chrome.debugger / webRequest       — không cần WAR
//   · không có code nào fetch/inject resource extension từ web page
// → WAR = [] (rỗng). Nếu SAU NÀY có luồng thật cần → thêm vào REQUIRED.
//   node tools/check-war.mjs          → kiểm tra (gate)
//   node tools/check-war.mjs --write  → ghi danh sách tối thiểu vào manifest
// ============================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const MANIFEST = join(ROOT, 'manifest.json');
const WRITE = process.argv.includes('--write');

// Danh sách TỐI THIỂU cần WAR. Hiện KHÔNG có (đã xác nhận cần 0).
const REQUIRED = [];

const manifestText = readFileSync(MANIFEST, 'utf8');
const manifest = JSON.parse(manifestText);
const current = (manifest.web_accessible_resources?.[0]?.resources) || [];

if (WRITE) {
  const re = /(\n\s*"resources":\s*\[)[\s\S]*?(\]\s*,\s*\n\s*"matches")/;
  if (!re.test(manifestText)) {
    console.error('[check-war] FAIL — không tìm thấy khối "resources" trong manifest.json.');
    process.exit(1);
  }
  const inner = REQUIRED.length
    ? `\n${REQUIRED.map((r) => `      ${JSON.stringify(r)}`).join(',\n')}\n    `
    : '';
  writeFileSync(MANIFEST, manifestText.replace(re, `$1${inner}$2`));
  console.log(`[check-war] WROTE — WAR: ${current.length} → ${REQUIRED.length} mục (tối thiểu).`);
  process.exit(0);
}

const extra = current.filter((f) => !REQUIRED.includes(f));
const missing = REQUIRED.filter((f) => !current.includes(f));

if (current.length === REQUIRED.length && missing.length === 0 && extra.length === 0) {
  console.log(`[check-war] OK — WAR tối thiểu (${REQUIRED.length} mục, đã xác nhận cần thiết).`);
  process.exit(0);
}
console.error('[check-war] FAIL — web_accessible_resources không khớp danh sách TỐI THIỂU:');
for (const m of missing) console.error('  · thiếu: ' + m);
for (const e of extra) console.error('  · dư (không cần WAR): ' + e);
console.error('  → chạy: node tools/check-war.mjs --write');
process.exit(1);
