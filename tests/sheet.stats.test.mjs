// ============================================================
// Sheet IDE — P17: Review ▸ Workbook Statistics (v3.95.0).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { createWorkbook, addSheet } from '../src/core/table/workbook.js';
import { workbookStats } from '../src/core/table/stats.js';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

describe('P17 · workbookStats', () => {
  it('đếm ô/công thức/chú thích/link/biểu đồ/ảnh/mảng gộp', () => {
    const wb = createWorkbook();
    const s = wb.sheets[0];
    s.cells = { A1: 1, B1: 2, C1: '=A1+B1', D1: 'text', E1: '' };
    s.comments = { A1: { text: 'x', author: 'u' } };
    s.charts = [{ id: 'c', type: 'column', range: 'A1:B2' }];
    s.pictures = [{ id: 'p', src: 'data:image/png;base64,AA' }];
    s.mergeCells = ['A1:B1'];
    s.links = { A1: { url: 'https://x.vn', text: 'x' } };
    wb.namedRanges = { Vung: { sheet: 'Sheet1', range: 'A1:B2' } };
    addSheet(wb, 'Hidden');
    wb.sheets[1].hidden = true;

    const st = workbookStats(wb);
    assert.equal(st.sheets, 2);
    assert.equal(st.hiddenSheets, 1);
    assert.equal(st.dataCells, 4);
    assert.equal(st.numeric, 2);
    assert.equal(st.formulas, 1);
    assert.equal(st.comments, 1);
    assert.equal(st.charts, 1);
    assert.equal(st.pictures, 1);
    assert.equal(st.merged, 1);
    assert.equal(st.links, 1);
    assert.equal(st.namedRanges, 1);
    assert.equal(st.activeSheet, 'Sheet1');
  });

  it('workbook rỗng vẫn trả số 0', () => {
    const st = workbookStats(createWorkbook());
    assert.equal(st.dataCells, 0);
    assert.equal(st.sheets, 1);
  });
});

describe('P17 · UI', () => {
  it('Review có nút Thống kê + module + CSS', () => {
    const html = read('sheet.html');
    assert.match(html, /id="btnWorkbookStats"/);
    assert.match(html, /<div class="rg-label">Workbook<\/div>/);
    assert.match(read('sheet.js'), /import "\.\/sheet\.stats\.js"/);
    const stats = read('sheet.stats.js');
    assert.match(stats, /openWorkbookStats/);
    assert.match(stats, /workbookStats/);
    assert.match(stats, /stats-grid/);
    assert.match(read('sheet.css'), /\.stats-row/);
  });
});
