// ============================================================
// Sheet IDE — P4 View modes (v3.65.0): Normal · Page Layout · Page Break.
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
const view = read('sheet.view.js');
const render = read('sheet.render.js');
const sheetJs = read('sheet.js');

describe('P4 · View modes — cấu trúc', () => {
  it('View tab có nhóm 3 chế độ + overlay ngắt trang', () => {
    for (const id of ['btnViewNormal', 'btnViewPageLayout', 'btnViewPageBreak']) {
      assert.ok(html.includes(`id="${id}"`), 'thiếu ' + id);
      assert.ok(view.includes(`"${id}"`), 'chưa wire ' + id);
    }
    assert.match(html, /id="pageBreaks"[^>]*hidden/);
    assert.match(html, /class="rg-label">Chế độ xem</);
  });

  it('status bar view buttons đã bật (không disabled)', () => {
    const ids = ['sbViewNormal', 'sbViewPageLayout', 'sbViewPageBreak'];
    for (const id of ids) {
      const tag = html.match(new RegExp('<button[^>]*id="' + id + '"[^>]*>'));
      assert.ok(tag, 'thiếu ' + id);
      assert.doesNotMatch(tag[0], /disabled/, id + ' vẫn disabled');
      assert.ok(view.includes(`"${id}"`), 'chưa wire ' + id);
    }
  });

  it('CSS: overlay + 2 chế độ + token màu ngắt trang', () => {
    assert.match(css, /\.page-breaks\s*\{[^}]*position:\s*absolute/);
    assert.match(css, /\.pb-area\s*\{/);
    assert.match(css, /body\.view-page-layout \.grid-spacer/);
    assert.match(css, /body\.view-page-break \.grid-spacer/);
    assert.match(css, /--page-break-color/);
    assert.doesNotMatch(css, /#2b579a/);
  });

  it('module view: API + lưu lựa chọn + hook render', () => {
    assert.match(view, /export function applyViewMode/);
    assert.match(view, /export function getViewMode/);
    assert.match(view, /function renderPageBreaks/);
    assert.match(view, /paw:sheet\.viewMode/);
    assert.match(view, /const PAGE_ROWS = 30/);
    assert.match(view, /const PAGE_COLS = 10/);
    assert.match(render, /H\.renderPageBreaks\?\.\(\)/);
    assert.match(sheetJs, /renderPageBreaks/);
  });

  it('sheet.js nạp module view', () => {
    assert.match(sheetJs, /from "\.\/sheet\.view\.js"/);
  });
});

// ─── Runtime ─────────────────────────────────────────────────
installDom();
if (globalThis.window) {
  globalThis.window.addEventListener = () => {};
  globalThis.window.removeEventListener = () => {};
}
const { applyViewMode, getViewMode, renderPageBreaks } =
  await import('../src/ui/sheet.view.js');

describe('P4 · View modes — runtime', () => {
  it('đổi chế độ hợp lệ; giá trị lạ về normal', () => {
    applyViewMode('page-layout', { silent: true });
    assert.equal(getViewMode(), 'page-layout');
    applyViewMode('page-break', { silent: true });
    assert.equal(getViewMode(), 'page-break');
    applyViewMode('khong-hop-le', { silent: true });
    assert.equal(getViewMode(), 'normal');
  });

  it('renderPageBreaks không ném khi chế độ thường/ngắt trang', () => {
    assert.doesNotThrow(() => renderPageBreaks());
    applyViewMode('page-break', { silent: true });
    assert.doesNotThrow(() => renderPageBreaks());
    applyViewMode('normal', { silent: true });
  });
});
