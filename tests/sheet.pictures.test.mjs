// ============================================================
// Sheet IDE — P15: Insert ▸ Pictures (v3.93.0).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  createWorkbook,
  normalizeWorkbook
} from '../src/core/table/workbook.js';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const html = read('sheet.html');
const css = read('sheet.css');
const pictures = read('sheet.pictures.js');

describe('P15 · Pictures', () => {
  it('Insert tab: nút Ảnh + file input + layer', () => {
    assert.match(html, /id="btnInsertPicture"/);
    assert.match(html, /id="picFileInput"/);
    assert.match(html, /accept="image\/png,image\/jpeg,image\/gif,image\/webp"/);
    assert.match(html, /id="pictureLayer"/);
    assert.match(html, /<div class="rg-label">Illustrations<\/div>/);
  });

  it('CSS layer + box + selected', () => {
    assert.match(css, /\.picture-layer\s*\{[^}]*position:\s*absolute/);
    assert.match(css, /\.picture-box/);
    assert.match(css, /\.picture-box\.selected/);
  });

  it('module: FileReader, add/remove, guard, hook', () => {
    assert.match(pictures, /export function addPicture/);
    assert.match(pictures, /export function removePicture/);
    assert.match(pictures, /export function renderPictures/);
    assert.match(pictures, /new FileReader\(\)/);
    assert.match(pictures, /readAsDataURL/);
    assert.match(pictures, /blockIfProtected/);
    assert.match(pictures, /H\.renderPictures = renderPictures/);
    assert.match(read('sheet.render.js'), /H\.renderPictures\?\.\(\)/);
    assert.match(read('sheet.js'), /import "\.\/sheet\.pictures\.js"/);
  });

  it('workbook normalize pictures', () => {
    const wb = createWorkbook();
    assert.deepEqual(wb.sheets[0].pictures, []);
    wb.sheets[0].pictures = [
      { id: 'p1', src: 'data:image/png;base64,AAA', name: 'a.png', anchor: 'B2', w: 100, h: 80 },
      { id: 'bad', src: 'https://x/y.png' },
      { id: 'no-src' },
      null
    ];
    normalizeWorkbook(wb);
    assert.equal(wb.sheets[0].pictures.length, 1);
    assert.equal(wb.sheets[0].pictures[0].id, 'p1');
    assert.equal(wb.sheets[0].pictures[0].w, 100);
    assert.equal(wb.sheets[0].pictures[0].dx, 0);
    assert.equal(wb.sheets[0].pictures[0].dy, 0);
  });
});
