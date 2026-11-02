// ============================================================
// Sheet IDE — P14: Insert Charts core model + SVG (v3.92.0).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  CHART_TYPES,
  buildChartModel,
  buildChartSvg
} from '../src/core/table/chart.js';
import {
  createWorkbook,
  normalizeWorkbook
} from '../src/core/table/workbook.js';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const matrix = [
  ['Tháng', 'Doanh thu'],
  ['T1', 10],
  ['T2', 20],
  ['T3', 30]
];

describe('P14 · chart model', () => {
  it('header + nhãn cột + series', () => {
    const m = buildChartModel(matrix, { type: 'column' });
    assert.equal(m.type, 'column');
    assert.equal(m.title, 'Doanh thu');
    assert.deepEqual(m.categories, ['T1', 'T2', 'T3']);
    assert.equal(m.series.length, 1);
    assert.equal(m.series[0].name, 'Doanh thu');
    assert.deepEqual(m.series[0].values, [10, 20, 30]);
  });

  it('nhiều series + giới hạn 4; pie chỉ 1 series', () => {
    const m = buildChartModel([
      ['SP', 'Q1', 'Q2', 'Q3', 'Q4', 'Q5'],
      ['A', 1, 2, 3, 4, 5],
      ['B', 2, 3, 4, 5, 6]
    ]);
    assert.equal(m.series.length, 4);
    assert.equal(m.title, 'Biểu đồ');
    const pie = buildChartModel(matrix, { type: 'pie' });
    assert.equal(pie.series.length, 1);
  });

  it('dữ liệu không hợp lệ → lỗi rõ ràng', () => {
    assert.throws(() => buildChartModel([]), /rỗng/);
    assert.throws(() => buildChartModel([['a', 'b']]), /dữ liệu số/);
  });

  it('SVG có title + cột/đường/tròn', () => {
    const col = buildChartSvg(buildChartModel(matrix), 360, 220);
    assert.match(col, /^<svg /);
    assert.match(col, /Doanh thu/);
    assert.match(col, /<rect /);
    assert.match(col, /<title>/);

    const line = buildChartSvg(buildChartModel(matrix, { type: 'line' }), 300, 180);
    assert.match(line, /<path /);
    assert.match(line, /<circle /);

    const pie = buildChartSvg(buildChartModel(matrix, { type: 'pie' }), 300, 180);
    assert.match(pie, /<path d="M/);
    assert.ok(CHART_TYPES.includes('bar'));
  });
});

describe('P14 · charts UI + workbook', () => {
  it('Insert tab có nút Biểu đồ + gallery + layer', () => {
    const html = read('sheet.html');
    assert.match(html, /id="btnInsertChart"/);
    assert.match(html, /id="chartGallery"/);
    for (const t of ['column', 'bar', 'line', 'pie']) {
      assert.match(html, new RegExp(`data-type="${t}"`));
    }
    assert.match(html, /id="chartLayer"/);
    assert.match(read('sheet.js'), /import "\.\/sheet\.charts\.js"/);
    assert.match(read('sheet.render.js'), /H\.renderCharts\?\.\(\)/);
  });

  it('module UI: insert/remove/render + guard protect', () => {
    const charts = read('sheet.charts.js');
    assert.match(charts, /export function insertChart/);
    assert.match(charts, /export function removeChart/);
    assert.match(charts, /export function renderCharts/);
    assert.match(charts, /blockIfProtected/);
    assert.match(charts, /H\.renderCharts = renderCharts/);
    assert.match(read('sheet.css'), /\.chart-box/);
  });

  it('workbook normalize charts', () => {
    const wb = createWorkbook();
    assert.deepEqual(wb.sheets[0].charts, []);

    wb.sheets[0].charts = [
      { id: 'x', type: 'line', range: 'A1:B3', title: 'T', anchor: 'C1', w: 400, h: 240 },
      { type: 'bad', range: 'A1:B2' },
      { type: 'pie' },
      null
    ];
    normalizeWorkbook(wb);
    assert.equal(wb.sheets[0].charts.length, 2);
    assert.equal(wb.sheets[0].charts[0].type, 'line');
    assert.equal(wb.sheets[0].charts[0].w, 400);
    assert.equal(wb.sheets[0].charts[0].dx, 0);
    assert.equal(wb.sheets[0].charts[0].dy, 0);
    assert.equal(wb.sheets[0].charts[1].type, 'column');
    assert.equal(wb.sheets[0].charts[1].w, 360);
  });
});
