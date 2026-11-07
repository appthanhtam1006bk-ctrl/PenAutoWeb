// ============================================================
// P12 — Sparklines: model + render math (src/core/table/sparklines.js).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SPARKLINE_TYPES, SPARKLINE_COLORS,
  normalizeSparklineGroup, pairSparklineRanges, createSparklineGroup,
  sparklineGroupAt, clearSparklineAt, clearSparklineGroup,
  sparklineValues, sparklineItemScale, sparklineGroupExtent, sparklineSvg,
  shiftSparklinesForSheet
} from '../src/core/table/sparklines.js';
import { createWorkbook } from '../src/core/table/workbook.js';
import { setCellAt, getCellAt } from '../src/core/table/sparse.js';

function sheetWithData() {
  const wb = createWorkbook();
  const s = wb.sheets[0];
  // B2:E4 — 3 hàng x 4 cột số
  const rows = [[10, 20, 15, 30], [5, -10, 25, 0], [7, 7, 7, 7]];
  rows.forEach((row, i) => row.forEach((v, j) => setCellAt(s.cells, i + 1, j + 1, v)));
  const getVal = (r, c) => getCellAt(s.cells, r, c);
  return { s, getVal };
}

describe('Sparklines — normalize', () => {
  it('defaults đầy đủ + id tự sinh', () => {
    const g = normalizeSparklineGroup({ items: [{ data: 'b2:e2', cell: 'f2' }] }, 2);
    assert.equal(g.id, 'spk-3');
    assert.equal(g.type, 'line');
    assert.equal(g.emptyCells, 'gap');
    assert.equal(g.minAxisType, 'individual');
    assert.equal(g.lineWeight, 1.25);
    assert.deepEqual(g.colors, SPARKLINE_COLORS);
    assert.deepEqual(g.items, [{ data: 'B2:E2', cell: 'F2' }]);
    assert.equal(g.markers, false);
  });
  it('lọc item hỏng, group rỗng → null', () => {
    assert.equal(normalizeSparklineGroup(null), null);
    assert.equal(normalizeSparklineGroup({ items: [] }), null);
    assert.equal(normalizeSparklineGroup({ items: [{ data: 'xx', cell: 'A1' }] }), null);
    const g = normalizeSparklineGroup({ items: [{ data: 'A1:B2', cell: 'C1' }, { data: 'A1', cell: 'zz' }] });
    assert.equal(g.items.length, 1);
  });
  it('type lạ → line; màu lạ → default; axis lạ → individual', () => {
    const g = normalizeSparklineGroup({
      type: 'pie', items: [{ data: 'A1:B1', cell: 'C1' }],
      colors: { series: 'red', negative: '#00FF00' }, minAxisType: 'xx', emptyCells: 'xx'
    });
    assert.equal(g.type, 'line');
    assert.equal(g.colors.series, SPARKLINE_COLORS.series);
    assert.equal(g.colors.negative, '#00ff00');
    assert.equal(g.minAxisType, 'individual');
    assert.equal(g.emptyCells, 'gap');
  });
  it('SPARKLINE_TYPES đúng 3 kiểu Excel', () => {
    assert.deepEqual(SPARKLINE_TYPES, ['line', 'column', 'stacked']);
  });
});

describe('Sparklines — pair + create', () => {
  it('ma trận hàng ↔ cột đích', () => {
    const items = pairSparklineRanges('B2:E4', 'F2:F4');
    assert.deepEqual(items, [
      { data: 'B2:E2', cell: 'F2' },
      { data: 'B3:E3', cell: 'F3' },
      { data: 'B4:E4', cell: 'F4' }
    ]);
  });
  it('ma trận cột ↔ hàng đích', () => {
    const items = pairSparklineRanges('B2:D5', 'B6:D6');
    assert.deepEqual(items, [
      { data: 'B2:B5', cell: 'B6' },
      { data: 'C2:C5', cell: 'C6' },
      { data: 'D2:D5', cell: 'D6' }
    ]);
  });
  it('lệch kích thước → throw', () => {
    assert.throws(() => pairSparklineRanges('B2:E4', 'F2:F3'), /Vùng đích/);
    assert.throws(() => pairSparklineRanges('B2:E4', 'F2:G4'), /Vùng đích/);
  });
  it('create đẩy vào sheet.sparklines + ghi đè ô đích đã có', () => {
    const { s } = sheetWithData();
    const g1 = createSparklineGroup(s, 'line', 'B2:E4', 'F2:F4');
    assert.equal(s.sparklines.length, 1);
    assert.equal(g1.items.length, 3);
    const g2 = createSparklineGroup(s, 'column', 'B2:E2', 'F2');
    assert.equal(s.sparklines.length, 2); // g1 mất F2, còn F3+F4
    assert.equal(s.sparklines[0].items.length, 2);
    assert.equal(g2.type, 'column');
    assert.equal(sparklineGroupAt(s, 1, 5).group.id, g2.id);
    assert.equal(sparklineGroupAt(s, 2, 5).group.id, g1.id);
    assert.equal(sparklineGroupAt(s, 0, 0), null);
  });
  it('create ghi đè toàn bộ group cũ → group cũ bị gỡ', () => {
    const { s } = sheetWithData();
    createSparklineGroup(s, 'line', 'B2:E2', 'F2');
    createSparklineGroup(s, 'stacked', 'B3:E3', 'F2');
    assert.equal(s.sparklines.length, 1);
    assert.equal(s.sparklines[0].type, 'stacked');
  });
});

describe('Sparklines — clear', () => {
  it('clearAt gỡ item, group rỗng bị xoá', () => {
    const { s } = sheetWithData();
    const g = createSparklineGroup(s, 'line', 'B2:E3', 'F2:F3');
    assert.equal(clearSparklineAt(s, 1, 5), true);
    assert.equal(g.items.length, 1);
    assert.equal(clearSparklineAt(s, 2, 5), true);
    assert.equal(s.sparklines.length, 0);
    assert.equal(clearSparklineAt(s, 9, 9), false);
  });
  it('clearGroup xoá cả nhóm', () => {
    const { s } = sheetWithData();
    const g = createSparklineGroup(s, 'column', 'B2:E4', 'F2:F4');
    assert.equal(clearSparklineGroup(s, g.id), true);
    assert.equal(s.sparklines.length, 0);
    assert.equal(clearSparklineGroup(s, 'nope'), false);
  });
});

describe('Sparklines — values + scale', () => {
  it('số giữ nguyên, rỗng/text → null', () => {
    const { s, getVal } = sheetWithData();
    setCellAt(s.cells, 1, 2, 'abc');
    const g = createSparklineGroup(s, 'line', 'B2:E2', 'F2');
    assert.deepEqual(sparklineValues(g.items[0], getVal), [10, null, 15, 30]);
  });
  it('individual scale theo item; equal values → padded', () => {
    const g = normalizeSparklineGroup({ items: [{ data: 'A1:C1', cell: 'D1' }] });
    const sc = sparklineItemScale(g, [7, 7, 7], { min: 0, max: 100 });
    assert.equal(sc.min, 6.5);
    assert.equal(sc.max, 7.5);
    const sc2 = sparklineItemScale(g, [1, 9], { min: 0, max: 100 });
    assert.deepEqual(sc2, { min: 1, max: 9 });
  });
  it('group scale dùng chung extent cả group', () => {
    const { s, getVal } = sheetWithData();
    const g = createSparklineGroup(s, 'line', 'B2:E4', 'F2:F4');
    g.minAxisType = 'group'; g.maxAxisType = 'group';
    const ext = sparklineGroupExtent(g, getVal);
    assert.equal(ext.min, -10);
    assert.equal(ext.max, 30);
    const sc = sparklineItemScale(g, [7, 7, 7, 7], ext);
    assert.deepEqual(sc, { min: -10, max: 30 });
  });
  it('custom axis dùng manualMin/Max', () => {
    const g = normalizeSparklineGroup({
      items: [{ data: 'A1:C1', cell: 'D1' }],
      minAxisType: 'custom', maxAxisType: 'custom', manualMin: -5, manualMax: 50
    });
    assert.deepEqual(sparklineItemScale(g, [1, 9], { min: 0, max: 1 }), { min: -5, max: 50 });
  });
});

describe('Sparklines — SVG', () => {
  const g0 = (over = {}) => normalizeSparklineGroup({
    type: 'line', items: [{ data: 'A1:D1', cell: 'E1' }], ...over
  });
  const sc = { min: 0, max: 10 };
  it('line: polyline + điểm đúng toạ độ', () => {
    const svg = sparklineSvg(g0(), [0, 5, 10], sc, 100, 30);
    assert.match(svg, /<polyline/);
    assert.match(svg, /stroke="#4472c4"/);
    assert.match(svg, /2\.00,28\.00/); // v=0 đáy
    assert.match(svg, /98\.00,2\.00/);  // v=10 đỉnh
  });
  it('gap: null cắt đoạn; span: nối liền; zero: về 0', () => {
    const gap = sparklineSvg(g0({ emptyCells: 'gap' }), [1, null, 9], sc, 100, 30);
    assert.equal((gap.match(/<polyline/g) || []).length, 0); // 2 đoạn 1 điểm → circle
    assert.equal((gap.match(/<circle/g) || []).length, 2);
    const span = sparklineSvg(g0({ emptyCells: 'span' }), [1, null, 9], sc, 100, 30);
    assert.equal((span.match(/<polyline/g) || []).length, 1);
    assert.match(span, /2\.00,25\.40 98\.00,/);
    const zero = sparklineSvg(g0({ emptyCells: 'zero' }), [1, null, 9], sc, 100, 30);
    assert.equal((zero.match(/<polyline/g) || []).length, 1);
    assert.match(zero, /50\.00,28\.00/); // null → 0 → đáy
  });
  it('markers/high/low/first/last/negative vẽ dot', () => {
    const svg = sparklineSvg(g0({ markers: true, high: true, low: true, first: true, last: true, negative: true }),
      [5, -2, 10, 3], { min: -2, max: 10 }, 100, 30);
    const dots = (svg.match(/<circle/g) || []).length;
    assert.ok(dots >= 8); // 4 markers + 1 negative + high + low + first + last (trùng toạ độ vẫn vẽ)
    assert.match(svg, /fill="#d00000"/);
  });
  it('column: rect từ baseline, âm dùng màu negative khi bật', () => {
    const svg = sparklineSvg(g0({ type: 'column', negative: true }), [5, -5], { min: -5, max: 5 }, 100, 30);
    assert.equal((svg.match(/<rect/g) || []).length, 2);
    assert.match(svg, /fill="#4472c4"/);
    assert.match(svg, /fill="#d00000"/);
    const noNeg = sparklineSvg(g0({ type: 'column' }), [5, -5], { min: -5, max: 5 }, 100, 30);
    assert.ok(!noNeg.includes('#d00000'));
  });
  it('column all-positive: itemScale kéo min về 0 (trục hoành Excel)', () => {
    const g = g0({ type: 'column' });
    const scale = sparklineItemScale(g, [10, 20], { min: 0, max: 1 });
    assert.deepEqual(scale, { min: 0, max: 20 });
    const svg = sparklineSvg(g, [10, 20], scale, 100, 30);
    assert.equal((svg.match(/<rect/g) || []).length, 2);
    assert.match(svg, /height="13\.00"/); // 10/20 = nửa chiều cao
  });
  it('stacked: dương trên trục, âm dưới, 0 trống', () => {
    const svg = sparklineSvg(g0({ type: 'stacked', negative: true }), [1, -1, 0, 2], sc, 100, 30);
    assert.equal((svg.match(/<rect/g) || []).length, 3);
    assert.match(svg, /fill="#d00000"/);
  });
  it('axis line chỉ khi hiện + có âm dương', () => {
    const g = g0({ displayXAxis: true });
    assert.match(sparklineSvg(g, [1, -1], { min: -1, max: 1 }, 100, 30), /stroke="#000000"/);
    assert.ok(!sparklineSvg(g, [1, 2], { min: 1, max: 2 }, 100, 30).includes('stroke="#000000"'));
  });
  it('rightToLeft đảo trục x', () => {
    const ltr = sparklineSvg(g0(), [0, 10], sc, 100, 30);
    const rtl = sparklineSvg(g0({ rightToLeft: true }), [0, 10], sc, 100, 30);
    assert.match(ltr, /points="2\.00,28\.00 98\.00,2\.00"/);
    assert.match(rtl, /points="98\.00,28\.00 2\.00,2\.00"/);
  });
  it('rỗng / ô quá nhỏ → chuỗi rỗng', () => {
    assert.equal(sparklineSvg(g0(), [], sc, 100, 30), '');
    assert.equal(sparklineSvg(g0(), [null, null], sc, 100, 30).includes('polyline'), false);
    assert.equal(sparklineSvg(g0(), [1], sc, 4, 4), '');
  });
});

describe('Sparklines — shift insert/delete', () => {
  it('insert hàng trước → dịch cả nguồn lẫn đích', () => {
    const { s } = sheetWithData();
    createSparklineGroup(s, 'line', 'B2:E4', 'F2:F4');
    shiftSparklinesForSheet(s, 'row', 0, 2);
    assert.deepEqual(s.sparklines[0].items[0], { data: 'B4:E4', cell: 'F4' });
  });
  it('insert trong nguồn → nguồn nở ra', () => {
    const { s } = sheetWithData();
    createSparklineGroup(s, 'line', 'B2:E2', 'F2');
    shiftSparklinesForSheet(s, 'col', 2, 1);
    assert.deepEqual(s.sparklines[0].items[0], { data: 'B2:F2', cell: 'G2' });
  });
  it('xoá hàng chứa ô đích → item bị gỡ', () => {
    const { s } = sheetWithData();
    createSparklineGroup(s, 'line', 'B2:E4', 'F2:F4');
    shiftSparklinesForSheet(s, 'row', 2, -1); // xoá hàng index 2 (F3)
    assert.deepEqual(s.sparklines[0].items.map((i) => i.cell), ['F2', 'F3']);
    assert.deepEqual(s.sparklines[0].items[1], { data: 'B3:E3', cell: 'F3' });
  });
  it('xoá sạch nguồn → item gỡ; group rỗng → xoá group', () => {
    const { s } = sheetWithData();
    createSparklineGroup(s, 'line', 'B2:E2', 'F2');
    shiftSparklinesForSheet(s, 'col', 1, -4); // xoá B:E
    assert.equal(s.sparklines.length, 0);
  });
  it('không có sparklines / count=0 → no-op', () => {
    const { s } = sheetWithData();
    shiftSparklinesForSheet(s, 'row', 0, 1);
    createSparklineGroup(s, 'line', 'B2:E2', 'F2');
    shiftSparklinesForSheet(s, 'row', 0, 0);
    assert.equal(s.sparklines[0].items[0].cell, 'F2');
  });
});