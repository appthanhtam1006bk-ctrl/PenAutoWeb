#!/usr/bin/env node
// ============================================================
// PenAutoWeb — tool: check-war
// Đảm bảo manifest.web_accessible_resources phủ ĐẦY ĐỦ asset phát hành
// (tránh lỗi import lúc chạy khi thêm module mới mà quên khai báo).
//   node tools/check-war.mjs          → kiểm tra (gate)
//   node tools/check-war.mjs --write  → ghi lại danh sách (đã expand) vào manifest
//
// Nguồn phát hành: content/*.js · ui/**/*.js · ui/*.html · ui/*.css ·
//                  platform/chrome/offscreen.html
// ============================================================
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const MANIFEST = join(ROOT, 'manifest.json');
const WRITE = process.argv.includes('--write');

const dir = (rel) => join(ROOT, rel);
const list = (rel, ext) =>
  readdirSync(dir(rel), { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(ext))
    .map((e) => `${rel}/${e.name}`);

function expected() {
  const out = [
    ...list('src/content', '.js'),
    ...list('src/ui', '.js'),
    ...list('src/ui', '.html'),
    ...list('src/ui', '.css'),
    ...list('src/ui/panels', '.js'),
    'src/platform/chrome/offscreen.html',
  ];
  return [...new Set(out)].sort();
}

const manifestText = readFileSync(MANIFEST, 'utf8');
const manifest = JSON.parse(manifestText);
const current = (manifest.web_accessible_resources?.[0]?.resources) || [];

// Chuyển entry (có thể là glob) → regex so khớp.
function entryToRe(entry) {
  const esc = entry.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
  return new RegExp(`^${esc}$`);
}
const matchers = current.map((e) => ({ e, re: entryToRe(e) }));
const covered = (file) => matchers.some((m) => m.re.test(file));

const exp = expected();
const missing = exp.filter((f) => !covered(f));
// Entry tĩnh (không glob) trỏ tới file không tồn tại → lỗi cấu hình.
const broken = current
  .filter((e) => !e.includes('*') && !e.includes('?'))
  .filter((e) => !exp.includes(e));

if (WRITE) {
  const body = exp.map((r) => `      ${JSON.stringify(r)}`).join(',\n');
  const re = /(\n\s*"resources":\s*\[)[\s\S]*?(\]\s*,\s*\n\s*"matches")/;
  if (!re.test(manifestText)) {
    console.error('[check-war] FAIL — không tìm thấy khối "resources" trong manifest.json.');
    process.exit(1);
  }
  const next = manifestText.replace(re, `$1\n${body}\n    $2`);
  writeFileSync(MANIFEST, next);
  console.log(`[check-war] WROTE — manifest.web_accessible_resources: ${current.length} → ${exp.length} mục.`);
  process.exit(0);
}

if (missing.length === 0 && broken.length === 0) {
  console.log(`[check-war] OK — ${exp.length} asset phát hành đều có trong web_accessible_resources.`);
  process.exit(0);
}
console.error('[check-war] FAIL — web_accessible_resources lệch với asset phát hành:');
for (const m of missing) console.error('  · thiếu: ' + m);
for (const b of broken) console.error('  · không tồn tại: ' + b);
console.error('  → chạy: node tools/check-war.mjs --write');
process.exit(1);
