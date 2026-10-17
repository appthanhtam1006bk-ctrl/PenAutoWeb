// ============================================================
// Sheet IDE — Excel 2021 P1: File/Backstage, QAT sạch, thu gọn ribbon.
// (Nạp runtime đã có smoke-ui; ở đây là guard tĩnh + cấu trúc.)
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, '..', 'src', 'ui', 'sheet.html'), 'utf8');
const css = readFileSync(join(here, '..', 'src', 'ui', 'sheet.css'), 'utf8');
const js = readFileSync(join(here, '..', 'src', 'ui', 'sheet.backstage.js'), 'utf8');
const kb = readFileSync(join(here, '..', 'src', 'ui', 'sheet.keyboard.js'), 'utf8');

describe('P1 · File tab + Backstage', () => {
  it('có tab File đứng trước Home và nút thu gọn ribbon', () => {
    const fileIdx = html.indexOf('id="btnFileTab"');
    const homeIdx = html.indexOf('data-ribbon-tab="home"');
    assert.ok(fileIdx > 0, 'thiếu #btnFileTab');
    assert.ok(fileIdx < homeIdx, 'File phải đứng trước Home (Excel 2021)');
    assert.match(html, /id="btnRibbonCollapse"/);
    assert.match(html, /id="backstage"[^>]*hidden/);
    assert.match(html, /id="bsNav"/);
    assert.match(html, /id="bsMain"/);
  });

  it('Backstage có đủ mục Excel', () => {
    for (const item of [
      'home', 'new', 'open', 'info', 'save', 'saveas',
      'export', 'print', 'close'
    ]) {
      assert.match(html, new RegExp('data-bs-item="' + item + '"'), 'thiếu mục ' + item);
    }
    assert.doesNotMatch(html, /data-bs-item="penautoweb"/);
  });

  it('QAT sạch logo/tiêu đề; scenario + hint chuyển đúng chỗ', () => {
    assert.doesNotMatch(html, /class="qat-logo"/, 'QAT còn logo');
    assert.doesNotMatch(html, /class="qat-title"/, 'QAT còn tiêu đề');
    assert.match(html, /class="qat-doc" id="scenarioInfo"/);
    assert.match(html, /<footer class="statusbar">[\s\S]*id="tbHint"/, 'tbHint phải nằm trong status bar');
  });

  it('CSS: Backstage + collapse có style, theme-aware, ẩn khi in', () => {
    assert.match(css, /\.backstage\s*\{[^}]*position:\s*fixed/);
    assert.match(css, /\.ribbon\.collapsed \.ribbon-body\s*\{\s*display:\s*none/);
    assert.match(css, /--bs-side-bg/);
    assert.match(css, /:root\[data-theme="dark"\]\s*\{[\s\S]*--bs-side-bg/);
    const printCss = html.slice(html.indexOf("@media print"), html.indexOf("</style>"));
    assert.match(printCss, /\.backstage/, 'thiếu ẩn Backstage khi in');
  });

  it('module nối File tab, Ctrl+F1 và các hành động', () => {
    assert.match(js, /btnFileTab/);
    assert.match(js, /btnRibbonCollapse/);
    assert.match(js, /export function toggleRibbon/);
    for (const a of [
      'new', 'import', 'save', 'export-xlsx', 'export-csv',
      'export-tsv', 'print', 'help', 'close'
    ]) {
      assert.ok(js.includes('"' + a + '"'), 'thiếu action ' + a);
    }
  });

  it('bàn phím: Ctrl+F1 thu gọn, F1 (không Ctrl) mở Help, chặn khi Backstage mở', () => {
    assert.match(kb, /k === "f1"[^\n]*toggleRibbon/);
    assert.match(kb, /e\.key === "F1" && !e\.ctrlKey && !e\.metaKey/);
    assert.match(kb, /isBackstageOpen\(\)\) return/);
  });

  it('sheet.js nạp module Backstage', () => {
    const sheetJs = readFileSync(join(here, '..', 'src', 'ui', 'sheet.js'), 'utf8');
    assert.match(sheetJs, /from "\.\/sheet\.backstage\.js"/);
  });

  it('không còn style/khai báo QAT cũ', () => {
    assert.doesNotMatch(css, /\.qat-logo\s*\{/);
    assert.doesNotMatch(css, /\.qat-title\s*\{/);
    assert.doesNotMatch(css, /\.qat-hint\s*\{/);
    assert.doesNotMatch(css, /\.qat-scenario\s*\{/);
  });
});
