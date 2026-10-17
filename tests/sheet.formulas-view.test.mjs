// ============================================================
// Sheet IDE — P12: Formulas tab (Defined Names, Show Formulas,
// Calculation) (v3.90.0).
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
const core = read('sheet.core.js');
const render = read('sheet.render.js');
const formulas = read('sheet.formulas.js');
const datatools = read('sheet.datatools.js');

describe('P12 · Formulas tab', () => {
  it('ribbon có Defined Names + Show Formulas + Calculation', () => {
    for (const id of ['btnDefineName', 'btnNameManager', 'btnShowFormulas', 'btnCalcNow', 'btnCalcSheet']) {
      assert.match(html, new RegExp(`id="${id}"`), 'thiếu ' + id);
    }
    assert.match(html, /<div class="rg-label">Defined Names<\/div>/);
    assert.match(html, /<div class="rg-label">Calculation<\/div>/);
  });

  it('Show Formulas: state + render + CSS + shortcut', () => {
    assert.match(core, /showFormulas: false/);
    assert.match(render, /state\.showFormulas && isFormula\(raw\)/);
    assert.match(render, /show-formula/);
    assert.match(css, /\.cell\.show-formula/);
    assert.match(formulas, /Ctrl\+`/);
    assert.match(formulas, /Backquote/);
    assert.match(formulas, /toggleShowFormulas/);
  });

  it('Calculation: F9 / Shift+F9 + invalidate cache', () => {
    assert.match(formulas, /invalidateFormulaCache/);
    assert.match(formulas, /e\.key === "F9"/);
    assert.match(formulas, /e\.shiftKey \? "sheet" : "all"/);
  });

  it('Defined Names dùng dialog sẵn có', () => {
    assert.match(datatools, /export \{[\s\S]*openNamedRangeDialog/);
    assert.match(datatools, /export \{[\s\S]*manageNamedRanges/);
    assert.match(formulas, /openNamedRangeDialog/);
    assert.match(formulas, /manageNamedRanges/);
    assert.match(read('sheet.js'), /import "\.\/sheet\.formulas\.js"/);
  });
});
