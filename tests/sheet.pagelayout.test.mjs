// ============================================================
// Sheet IDE — P2h: Page Layout settings (v3.85.0).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { normalizeWorkbook } from '../src/core/table/workbook.js';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const html = read('sheet.html');
const page = read('sheet.pagelayout.js');
const datatools = read('sheet.datatools.js');
const sheetJs = read('sheet.js');

describe('P2h · Page Layout', () => {
  it('HTML có 4 nút Page Setup', () => {
    for (const id of ['btnPLMargins', 'btnPLOrientation', 'btnPLSize', 'btnPLPrintArea']) {
      assert.ok(html.includes(`id="${id}"`), 'thiếu ' + id);
    }
    assert.match(html, /class="rg-label">Page Setup</);
  });

  it('pageSetup mặc định khi normalize (A4 portrait, lề 19mm)', () => {
    const wb = normalizeWorkbook({ activeSheet: 'S1', sheets: [{ name: 'S1' }] });
    const ps = wb.sheets[0].pageSetup;
    assert.equal(ps.orientation, 'portrait');
    assert.equal(ps.paper, 'A4');
    assert.deepEqual(ps.margins, { top: 19, right: 19, bottom: 19, left: 19 });
  });

  it('module: presets + menu run + print area', () => {
    assert.match(page, /const MARGINS = \{/);
    assert.match(page, /normal: \{ top: 19/);
    assert.equal((page.match(/run: /g) || []).length >= 6, true);
    assert.match(page, /function setPrintArea\(\)/);
    assert.match(page, /s\.printArea = makeAddr\(r1, c1\)/);
    assert.match(page, /clearPrintArea/);
    assert.match(sheetJs, /import "\.\/sheet\.pagelayout\.js"/);
  });

  it('doPrint áp dụng @page + printArea', () => {
    assert.match(datatools, /printPageStyle/);
    assert.match(datatools, /@page \{ size:/);
    assert.match(datatools, /s\.printArea/);
    assert.match(datatools, /parseRange\(s\.printArea\)/);
    assert.match(datatools, /orientation === "landscape" \? "landscape" : "portrait"/);
  });
});
