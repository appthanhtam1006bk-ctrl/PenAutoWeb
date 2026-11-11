// ============================================================
// v3.109.0 — Cut/Copy/Paste chéo sheet: viền + xóa nguồn đúng sheet
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const clipboard = readFileSync(join(ui, 'sheet.clipboard.js'), 'utf8');
const render = readFileSync(join(ui, 'sheet.render.js'), 'utf8');

describe('clipboard chéo sheet — state nhớ sheet nguồn', () => {
  it('doCopy/doCut ghi sheet nguồn vào copyRange/cutRange', () => {
    assert.match(clipboard, /state\.copyRange = \{ \.\.\.normRange\(getSelectionRange\(\)\), sheet: s \? s\.name : null \}/);
    assert.match(clipboard, /state\.cutRange = \{ r1, r2, c1, c2, sheet: s \? s\.name : null \}/);
  });

  it('xóa nguồn cut trên đúng sheet (kể cả sheet khác sheet đang dán)', () => {
    assert.match(clipboard, /function clearCutSource\(\)/);
    assert.match(clipboard, /findSheet\(state\.workbook, cr\.sheet\)/);
    assert.match(clipboard, /if \(state\.cutRange\) clearCutSource\(\);/);
  });

  it('hai đường dán (sự kiện paste + nút ribbon) đều dùng clearCutSource', () => {
    const hits = clipboard.match(/if \(state\.cutRange\) clearCutSource\(\);/g) || [];
    assert.equal(hits.length, 2);
  });
});

describe('clipboard chéo sheet — viền cut/copy chỉ ở sheet nguồn', () => {
  it('render so state.*Range.sheet với sheet đang vẽ', () => {
    assert.match(render, /state\.cutRange && \(!state\.cutRange\.sheet \|\| state\.cutRange\.sheet === s\.name\)/);
    assert.match(render, /state\.copyRange && \(!state\.copyRange\.sheet \|\| state\.copyRange\.sheet === s\.name\)/);
  });
});
