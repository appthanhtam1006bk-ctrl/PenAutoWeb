// ============================================================
// Sheet IDE — P2d: Clear + Merge dropdown (v3.81.0).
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
const interaction = read('sheet.interaction.js');
const clear = read('sheet.clear.js');
const ribbon = read('sheet.ribbon.js');
const cells = read('sheet.cells.js');

describe('P2d · Clear dropdown', () => {
  it('HTML có split Xóa + dropdown', () => {
    assert.match(html, /id="clearSplitBtn"/);
    assert.match(html, /id="btnClearAll"/);
    assert.match(html, /id="btnClearDropdown"/);
  });

  it('clear.js: 4 hành động + history/render', () => {
    for (const fn of ['clearAllSelection', 'clearFormatsSelection', 'clearContentsSelection', 'clearCommentsSelection']) {
      assert.match(clear, new RegExp('export function ' + fn + '\\(\\)'));
    }
    assert.match(clear, /pushHistory/);
    assert.match(clear, /render\(\)/);
    assert.match(clear, /delete s\.cells\[addr\]/);
    assert.match(clear, /delete s\.formats\[addr\]/);
    assert.match(clear, /delete s\.comments\[addr\]/);
  });

  it('menu Xóa + handler nối đúng', () => {
    assert.match(interaction, /function openClearMenu\(anchor\)/);
    assert.match(interaction, /cmd: "clearAll"/);
    assert.match(interaction, /cmd: "clearFormats"/);
    assert.match(interaction, /cmd: "clearContents"/);
    assert.match(interaction, /cmd: "clearComments"/);
    assert.match(interaction, /case "clearAll": clearAllSelection\(\)/);
  });
});

describe('P2d · Merge dropdown', () => {
  it('HTML có split Gộp ô', () => {
    assert.match(html, /id="mergeSplitBtn"/);
    assert.match(html, /id="btnMergeDropdown"/);
  });

  it('cells.js có Merge Across + export', () => {
    assert.match(cells, /function mergeAcrossSelection\(\)/);
    assert.match(cells, /export \{[\s\S]*mergeAcrossSelection/);
  });

  it('menu Gộp + handler; nút chính căn giữa', () => {
    assert.match(interaction, /function openMergeMenu\(anchor\)/);
    assert.match(interaction, /cmd: "mergeCenter"/);
    assert.match(interaction, /cmd: "mergeAcross"/);
    assert.match(interaction, /cmd: "unmergeSel"/);
    assert.match(interaction, /case "mergeAcross": mergeAcrossSelection\(\)/);
    assert.match(ribbon, /mergeSelection\(\);[\s\S]{0,80}\$\("fmtAlignCenter"\)\?\.click\(\)/);
  });
});
