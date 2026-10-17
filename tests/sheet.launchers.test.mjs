// ============================================================
// Sheet IDE — P2b: group launchers + ARIA ribbon (v3.78.0).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const launchers = read('sheet.launchers.js');
const css = read('sheet.css');
const ribbon = read('sheet.ribbon.js');
const sheetJs = read('sheet.js');

describe('P2b · group launcher', () => {
  it('map nhóm → dialog + tạo nút .rg-launcher', () => {
    for (const g of ['Clipboard', 'Font', 'Alignment', 'Number', 'Styles', 'Cells', 'Editing', 'Function Library']) {
      assert.ok(launchers.includes(g), 'thiếu nhóm ' + g);
    }
    assert.match(launchers, /openFormatCellsDialog/);
    assert.match(launchers, /openConditionalFormatDialog/);
    assert.match(launchers, /openFindReplace/);
    assert.match(launchers, /openPasteSpecialDialog/);
    assert.match(launchers, /openInsertFunctionDialog/);
    assert.match(launchers, /className = "rg-launcher"/);
    assert.match(launchers, /aria-label/);
  });

  it('CSS: group relative + launcher góc dưới-phải', () => {
    assert.match(css, /\.ribbon-group\s*\{[^}]*position:\s*relative/);
    assert.match(css, /\.rg-launcher\s*\{[^}]*position:\s*absolute/);
    assert.match(css, /\.rg-launcher\s*\{[^}]*right:\s*2px/);
    assert.match(css, /\.rg-launcher:focus-visible/);
  });
});

describe('P2b · ARIA ribbon', () => {
  it('tablist/tab/tabpanel + aria-selected + tabIndex', () => {
    assert.match(launchers, /setAttribute\("role", "tablist"\)/);
    assert.match(launchers, /setAttribute\("role", "tab"\)/);
    assert.match(launchers, /setAttribute\("role", "tabpanel"\)/);
    assert.match(launchers, /aria-selected/);
    assert.match(launchers, /setAttribute\("tabindex"/);
  });

  it('status bar role=status + live', () => {
    assert.match(launchers, /setAttribute\("role", "status"\)/);
    assert.match(launchers, /"aria-live", "polite"/);
  });

  it('điều hướng tab bằng Arrow/Home/End', () => {
    assert.match(launchers, /ArrowLeft/);
    assert.match(launchers, /ArrowRight/);
    assert.match(launchers, /Home/);
    assert.match(launchers, /End/);
    assert.match(launchers, /tabs\[next\]\.click\(\)/);
  });

  it('ribbon.js đồng bộ aria-selected khi đổi tab', () => {
    assert.match(ribbon, /setAttribute\("aria-selected", "false"\)/);
    assert.match(ribbon, /setAttribute\("aria-selected", "true"\)/);
    assert.match(ribbon, /setAttribute\("tabindex", "0"\)/);
  });

  it('sheet.js nạp module launchers', () => {
    assert.match(sheetJs, /import "\.\/sheet\.launchers\.js"/);
  });
});
