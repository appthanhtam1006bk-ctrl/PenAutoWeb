// ============================================================
// Sheet IDE — P16: Insert ▸ Link (v3.94.0).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { installDom } from './helpers.mjs';

import {
  createWorkbook,
  normalizeWorkbook
} from '../src/core/table/workbook.js';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const html = read('sheet.html');
const css = read('sheet.css');
const render = read('sheet.render.js');
const hyperlink = read('sheet.hyperlink.js');

describe('P16 · Link', () => {
  it('Insert tab: nút + dialog + trường nhập', () => {
    assert.match(html, /id="btnInsertLink"/);
    assert.match(html, /id="linkDialog"/);
    assert.match(html, /id="linkUrl"/);
    assert.match(html, /id="linkText"/);
    assert.match(html, /id="linkApply"/);
    assert.match(html, /id="linkRemove"/);
    assert.match(html, /<div class="rg-label">Links<\/div>/);
  });

  it('render: class has-link + CSS + tooltip URL', () => {
    assert.match(render, /has-link/);
    assert.match(render, /s\.links/);
    assert.match(render, /link\.url/);
    assert.match(css, /\.cell\.has-link/);
  });

  it('module: Ctrl+K, Ctrl+Click, guard, normalize', () => {
    assert.match(hyperlink, /export function openLinkDialog/);
    assert.match(hyperlink, /export function normalizeUrl/);
    assert.match(hyperlink, /Ctrl\+K/);
    assert.match(hyperlink, /ctrlKey/);
    assert.match(hyperlink, /blockIfProtected/);
    assert.match(hyperlink, /window\.open/);
    assert.match(read('sheet.js'), /import "\.\/sheet\.hyperlink\.js"/);
  });

  it('workbook normalize links', () => {
    const wb = createWorkbook();
    assert.deepEqual(wb.sheets[0].links, {});
    wb.sheets[0].links = {
      b2: { url: 'https://example.com', text: 'X' },
      C3: { url: 'javascript:alert(1)' },
      D4: { url: 'mailto:a@b.c' },
      E5: null
    };
    normalizeWorkbook(wb);
    assert.equal(wb.sheets[0].links.B2.url, 'https://example.com');
    assert.equal(wb.sheets[0].links.B2.text, 'X');
    assert.equal(wb.sheets[0].links.C3, undefined);
    assert.equal(wb.sheets[0].links.D4.url, 'mailto:a@b.c');
    assert.equal(wb.sheets[0].links.E5, undefined);
  });
});

installDom();
if (globalThis.window) {
  globalThis.window.addEventListener = () => {};
  globalThis.window.removeEventListener = () => {};
}
const { normalizeUrl } = await import('../src/ui/sheet.hyperlink.js');

describe('P16 · normalizeUrl', () => {
  it('chấp nhận http/https/mailto, tự thêm https cho www/domain', () => {
    assert.equal(normalizeUrl('https://a.vn/x'), 'https://a.vn/x');
    assert.equal(normalizeUrl('www.example.com'), 'https://www.example.com');
    assert.equal(normalizeUrl('example.com/path'), 'https://example.com/path');
    assert.equal(normalizeUrl('mailto:a@b.c'), 'mailto:a@b.c');
  });

  it('chặn scheme nguy hiểm + rỗng', () => {
    assert.equal(normalizeUrl('javascript:alert(1)'), null);
    assert.equal(normalizeUrl('data:text/html,x'), null);
    assert.equal(normalizeUrl('   '), null);
  });
});
