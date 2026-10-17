// ============================================================
// Sheet IDE — P18: Font family / size / grow-shrink (v3.96.0).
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
const datatools = read('sheet.datatools.js');
const layout = read('sheet.layout.js');

describe('P18 · Font controls (ribbon)', () => {
  it('HTML: select phông/cỡ + nút tăng/giảm có id và không disabled', () => {
    for (const id of ['fmtFont', 'fmtSize', 'fmtGrowFont', 'fmtShrinkFont']) {
      assert.match(html, new RegExp(`id="${id}"`), 'thiếu ' + id);
    }
    const fontSelect = html.slice(html.indexOf('id="fmtFont"'), html.indexOf('</select>', html.indexOf('id="fmtFont"')));
    assert.doesNotMatch(fontSelect, /disabled/);
    assert.match(fontSelect, /Times New Roman/);
    assert.match(fontSelect, /Calibri/);
    const sizeSelect = html.slice(html.indexOf('id="fmtSize"'), html.indexOf('</select>', html.indexOf('id="fmtSize"')));
    assert.doesNotMatch(sizeSelect, /disabled/);
    assert.match(sizeSelect, /<option>72<\/option>/);
    assert.match(html, /id="fmtGrowFont" title="Tăng cỡ chữ/);
    assert.match(html, /id="fmtShrinkFont" title="Giảm cỡ chữ/);
  });

  it('datatools: apply font/size, grow/shrink, AutoFit hàng', () => {
    assert.match(datatools, /FONT_SIZES/);
    assert.match(datatools, /function nextFontSize/);
    assert.match(datatools, /function applyFontSize/);
    assert.match(datatools, /fmtFont"\)\?\.addEventListener\("change"/);
    assert.match(datatools, /fmtSize"\)\?\.addEventListener\("change"/);
    assert.match(datatools, /fmtGrowFont"\)\?\.addEventListener/);
    assert.match(datatools, /fmtShrinkFont"\)\?\.addEventListener/);
    assert.match(datatools, /Ctrl\+Shift\+>/);
    assert.match(datatools, /patch\.size/);
    assert.match(datatools, /rowHeights/);
  });

  it('auto-fit cột/hàng đo theo phông + cỡ chữ hiện tại', () => {
    assert.match(layout, /function autofitFont/);
    assert.match(layout, /measureTextWidth/);
    assert.match(layout, /applyNumberFormat\(computeCell/);
    assert.match(layout, /getFormat\(s, r, c\)/);
    assert.match(layout, /fmt\?\.wrap/);
  });

  it('toolbar đồng bộ giá trị theo ô đang chọn', () => {
    assert.match(layout, /setFontChoice/);
    assert.match(layout, /fmtFont/);
    assert.match(layout, /fmtSize/);
  });
});

installDom();
if (globalThis.window) {
  globalThis.window.addEventListener = () => {};
  globalThis.window.removeEventListener = () => {};
}
const { formatStyle } = await import('../src/ui/sheet.core.js');

describe('P18 · formatStyle', () => {
  it('xuất font-family/font-size/line-height', () => {
    const css = formatStyle({ font: 'Times New Roman', size: 20 });
    assert.match(css, /font-family:'Times New Roman'/);
    assert.doesNotMatch(css, /"/);
    assert.match(css, /font-size:20pt/);
    assert.match(css, /line-height:24\.40pt/);
  });

  it('lọc ký tự nguy hiểm trong tên phông', () => {
    const css = formatStyle({ font: 'Arial;background:url(x)', size: 12 });
    assert.doesNotMatch(css, /background:/);
    assert.doesNotMatch(css, /url\(/);
    assert.match(css, /font-size:12pt/);
  });
});
