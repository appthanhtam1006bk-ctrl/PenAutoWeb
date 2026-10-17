// ============================================================
// Sheet IDE — P11: View ▸ Zoom (v3.89.0).
// Hộp thoại Zoom, 100%, Zoom to Selection; dải 10–400%.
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
const status = read('sheet.statusbar.js');
const zoom = read('sheet.zoom.js');

describe('P11 · View ▸ Zoom', () => {
  it('ribbon View có nhóm Zoom + 3 nút', () => {
    assert.match(html, /id="btnZoomDialog"/);
    assert.match(html, /id="btnZoom100"/);
    assert.match(html, /id="btnZoomSelection"/);
    assert.match(html, /<div class="rg-label">Zoom<\/div>/);
  });

  it('dialog Zoom có preset, custom, fit', () => {
    assert.match(html, /id="zoomDialog"/);
    for (const v of ['200', '100', '75', '50', '25', 'custom', 'fit']) {
      assert.match(html, new RegExp(`name="zoomPreset" value="${v}"`));
    }
    assert.match(html, /id="zoomCustom"/);
    assert.match(html, /id="zoomApply"/);
  });

  it('module dùng applyZoomPct + fit selection', () => {
    assert.match(zoom, /applyZoomPct/);
    assert.match(zoom, /zoomToSelection/);
    assert.match(zoom, /getColWidth/);
    assert.match(zoom, /getRowHeight/);
    assert.match(zoom, /getSelectionRange/);
    assert.match(zoom, /gridScroll/);
    assert.match(read('sheet.js'), /import "\.\/sheet\.zoom\.js"/);
  });

  it('statusbar export zoom + dải 10–400', () => {
    assert.match(status, /applyZoomPct/);
    assert.match(status, /clamp\(Math\.round\(pct \/ 10\) \* 10, 10, 400\)/);
    assert.match(html, /id="zoomRange" min="10" max="400"/);
    assert.match(css, /\.zoom-list/);
  });
});

installDom();
if (globalThis.window) {
  globalThis.window.addEventListener = () => {};
  globalThis.window.removeEventListener = () => {};
}
const { currentPct } = await import('../src/ui/sheet.zoom.js');

describe('P11 · zoom runtime', () => {
  it('currentPct khớp state.zoom mặc định', () => {
    assert.equal(currentPct(), 100);
  });
});
