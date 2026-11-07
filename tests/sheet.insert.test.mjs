// ============================================================
// Sheet IDE — Insert: Table gallery + Symbol (v3.86.0).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const html = read('sheet.html');
const css = read('sheet.css');
const src = read('sheet.insert.js');
const sheetJs = read('sheet.js');

describe('Insert · Table + Symbol', () => {
  it('HTML: nút Bảng/Ký tự + dialog symbol', () => {
    assert.match(html, /id="btnInsertTable"/);
    assert.match(html, /id="btnInsertSymbol"/);
    assert.match(html, /id="symbolDialog"[^>]*hidden/);
    assert.match(html, /id="symbolGrid"/);
    assert.match(html, /id="symbolClose"/);
  });

  it('CSS grid symbol', () => {
    assert.match(css, /\.symbol-grid\s*\{[^}]*grid-template-columns/);
    assert.match(css, /\.symbol-btn\s*\{/);
  });

  it('module: Create Table + symbol insert', () => {
    assert.match(src, /openCreateTableDialog/);
    assert.match(src, /export function openSymbolDialog/);
    assert.match(src, /const SYMBOLS = \[/);
    assert.match(src, /state\.editing\.value = String\(state\.editing\.value \|\| ""\) \+ sym/);
    assert.match(src, /fb\.value\.slice\(0, start\) \+ sym/);
    assert.match(src, /data-sym/);
    assert.match(sheetJs, /import "\.\/sheet\.insert\.js"/);
  });
});
