// ============================================================
// Sheet IDE — P1b: Tell-me search (v3.84.0).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { installDom } from './helpers.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const html = read('sheet.html');
const css = read('sheet.css');
const src = read('sheet.tellme.js');
const sheetJs = read('sheet.js');

describe('P1b · Tell-me search', () => {
  it('HTML có ô tìm + dropdown', () => {
    assert.match(html, /id="tellmeInput"/);
    assert.match(html, /id="tellmeResults"/);
    assert.match(html, /placeholder="Tìm lệnh, trợ giúp…"/);
  });

  it('CSS dropdown + item', () => {
    assert.match(css, /\.tellme\s*\{[^}]*position:\s*relative/);
    assert.match(css, /\.tellme-results\s*\{[^}]*position:\s*absolute/);
    assert.match(css, /\.tellme-item/);
  });

  it('module dùng Registry + Help + phím', () => {
    assert.match(src, /getAllCommands/);
    assert.match(src, /runCommand/);
    assert.match(src, /HELP_SECTIONS/);
    assert.match(src, /openHelp/);
    assert.match(src, /ArrowDown/);
    assert.match(src, /export function searchTellme/);
    assert.match(sheetJs, /import "\.\/sheet\.tellme\.js"/);
  });
});

installDom();
if (globalThis.window) {
  globalThis.window.addEventListener = () => {};
  globalThis.window.removeEventListener = () => {};
}
const { searchTellme } = await import('../src/ui/sheet.tellme.js');

describe('P1b · searchTellme', () => {
  it('tìm theo nhãn lệnh', () => {
    const hits = searchTellme('lọc');
    assert.ok(hits.some((h) => h.label === 'Lọc'), JSON.stringify(hits.map((h) => h.label)));
  });

  it('tìm theo mục Hướng dẫn / nhãn PenAutoWeb', () => {
    const hits = searchTellme('phím tắt');
    assert.ok(hits.length > 0);
    assert.ok(hits.some((h) => h.label.toLowerCase().includes('phím tắt')));
  });

  it('rỗng/không có → []', () => {
    assert.deepEqual(searchTellme(''), []);
    assert.deepEqual(searchTellme('zzz-khong-co'), []);
  });
});
