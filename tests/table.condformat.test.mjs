// ============================================================
// Conditional Formatting — logic thuần (src/core/table/condformat.js)
// + CRUD/đánh giá theo ô (workbook.js). Excel 2021: 9 kiểu rule,
// ngưỡng cfvo, ưu tiên & stopIfTrue.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cfRangeParts, cfKind, needsStats, iconCount, CF_KINDS, CF_ICON_SETS, CF_ICON_DEFAULTS,
  numberize, rangeStats, emptyStats, percentile, resolveThreshold,
  isTopBottom, isVsAverage, isDuplicateKind, barSpan, barCss,
  scaleColorFor, iconIndexFor, parseHex, toHex, mixColor, rgbaOf,
  cellMatches, describeCond, shiftFormulaRefs
} from '../src/core/table/condformat.js';
import {
  addConditionalFormat, removeConditionalFormat, updateConditionalFormat,
  moveConditionalFormat, matchConditionalFormat, getFormatsForCell
} from '../src/core/table/workbook.js';

const S = (...values) => rangeStats(values);

// ============================================================
describe('CF — phạm vi rule (cfRangeParts)', () => {
  it('A1:B3 -> toạ độ 0-based đúng', () => {
    assert.deepEqual(cfRangeParts('A1:B3'), { r1: 0, r2: 2, c1: 0, c2: 1 });
    assert.deepEqual(cfRangeParts('C5:A1'), { r1: 0, r2: 4, c1: 0, c2: 2 });  // tự đảo góc
  });

  it('một ô "B2" cũng là phạm vi hợp lệ (hồi quy: rule ô đơn từng không khớp)', () => {
    assert.deepEqual(cfRangeParts('B2'), { r1: 1, r2: 1, c1: 1, c2: 1 });
  });

  it('rỗng / sai cú pháp -> null', () => {
    assert.equal(cfRangeParts(''), null);
    assert.equal(cfRangeParts(null), null);
    assert.equal(cfRangeParts('A1:B'), null);
  });
});

// ============================================================
describe('CF — kiểu rule', () => {
  it('legacy type "cell" được ánh xạ sang cellIs', () => {
    assert.equal(cfKind({ type: 'cell', op: '>' }), 'cellIs');
  });

  it('kiểu lạ -> null (không đánh giá)', () => {
    assert.equal(cfKind({ type: 'không-tồn-tại' }), null);
    assert.equal(cfKind(undefined), null);
  });

  it('đủ 9 kiểu Excel 2021', () => {
    assert.deepEqual(CF_KINDS, ['cellIs', 'contains', 'custom', 'top10', 'average',
      'duplicate', 'dataBar', 'colorScale', 'iconSet']);
    for (const k of CF_KINDS) assert.equal(cfKind({ type: k }), k);
  });

  it('rule cần số liệu cả vùng', () => {
    assert.equal(needsStats({ type: 'top10' }), true);
    assert.equal(needsStats({ type: 'dataBar' }), true);
    assert.equal(needsStats({ type: 'cellIs', op: '>' }), false);
    assert.equal(needsStats({ type: 'cell', op: '>' }), false);
  });

  it('18 bộ biểu tượng OOXML + đếm icon theo ký tự số đầu', () => {
    assert.equal(CF_ICON_SETS.length, 18);
    assert.equal(iconCount('3Arrows'), 3);
    assert.equal(iconCount('5ArrowsGray'), 5);
    assert.equal(iconCount('4RedToBlack'), 4);
    assert.equal(iconCount(''), 3);
    assert.deepEqual(CF_ICON_DEFAULTS[3], [0, 33, 67]);
    assert.deepEqual(CF_ICON_DEFAULTS[5], [0, 20, 40, 60, 80]);
  });
});

// ============================================================
describe('CF — số hoá giá trị (numberize)', () => {
  it('số, chuỗi số, phân nhóm + dấu thập phân EU', () => {
    assert.equal(numberize(42), 42);
    assert.equal(numberize('42'), 42);
    assert.equal(numberize('-3.5'), -3.5);
    assert.equal(numberize('1,234.5'), 1234.5);
    assert.equal(numberize('1.234,5'), 1234.5);
  });

  it('không phải số -> null', () => {
    assert.equal(numberize('abc'), null);
    assert.equal(numberize(''), null);
    assert.equal(numberize(null), null);
    assert.equal(numberize(undefined), null);
    assert.equal(numberize(true), null);
    assert.equal(numberize('#DIV/0!'), null);
  });
});

// ============================================================
describe('CF — thống kê vùng (rangeStats)', () => {
  it('bỏ qua ô trống, chuỗi và lỗi; tính trung bình + độ lệch chuẩn tổng thể', () => {
    const st = S(1, 5, 5, 'x', null, undefined, '');
    assert.equal(st.count, 3);
    assert.deepEqual(st.nums, [1, 5, 5]);
    assert.deepEqual(st.sorted, [1, 5, 5]);
    assert.equal(st.min, 1);
    assert.equal(st.max, 5);
    assert.equal(Math.round(st.avg * 1000) / 1000, 3.667);
    assert.equal(Math.round(st.sd * 10000) / 10000, 1.8856);
  });

  it('đếm trùng theo khoá chuẩn hoá (số 5 != "5 " nhưng "Abc" == "abc")', () => {
    const st = S(5, 5, 'Abc', 'abc', '', null);
    assert.equal(st.counts.get('n5'), 2);
    assert.equal(st.counts.get('sabc'), 2);
  });

  it('vùng rỗng -> min/max/avg null, sd 0', () => {
    const st = emptyStats();
    assert.equal(st.count, 0);
    assert.equal(st.min, null);
    assert.equal(st.max, null);
    assert.equal(st.avg, null);
    assert.equal(st.sd, 0);
  });

  it('PERCENTILE.INC khớp Excel (nội suy)', () => {
    const st = S(10, 20, 30, 40);
    assert.equal(percentile(st.sorted, 0), 10);
    assert.equal(percentile(st.sorted, 100), 40);
    assert.equal(percentile(st.sorted, 50), 25);
    assert.equal(percentile(st.sorted, 25), 17.5);
    assert.equal(percentile([], 50), null);
  });
});

// ============================================================
describe('CF — ngưỡng cfvo (resolveThreshold)', () => {
  const st = S(0, 10, 20, 30, 40, 50);

  it('min | max | auto | num', () => {
    assert.equal(resolveThreshold({ type: 'min' }, st), 0);
    assert.equal(resolveThreshold({ type: 'max' }, st), 50);
    assert.equal(resolveThreshold({ type: 'auto' }, st), 0);
    assert.equal(resolveThreshold({ type: 'num', val: 12 }, st), 12);
    assert.equal(resolveThreshold(null, st), null);
  });

  it('percent nội suy theo min/max, percentile theo tập số', () => {
    assert.equal(resolveThreshold({ type: 'percent', val: 50 }, st), 25);
    assert.equal(resolveThreshold({ type: 'percent', val: 10 }, st), 5);
    assert.equal(resolveThreshold({ type: 'percentile', val: 50 }, st), 25);
    assert.equal(resolveThreshold({ type: 'percent', val: 50 }, emptyStats()), null);
  });

  it('formula: bỏ dấu "=" và nhờ hooks.evalFormula', () => {
    const hooks = { evalFormula: (e) => (e === 'A1*2' ? 8 : null) };
    assert.equal(resolveThreshold({ type: 'formula', val: '=A1*2' }, st, hooks), 8);
    assert.equal(resolveThreshold({ type: 'formula', val: 'A1*2' }, st, hooks), 8);
    assert.equal(resolveThreshold({ type: 'formula', val: '=B1' }, st), null);
    assert.equal(resolveThreshold({ type: 'formula', val: '7' }, st), 7);
  });

  it('hooks báo lỗi -> null, không làm hỏng cả lượt vẽ', () => {
    const boom = { evalFormula: () => { throw new Error('bad'); } };
    assert.equal(resolveThreshold({ type: 'formula', val: 'X' }, st, boom), null);
  });
});

// ============================================================
describe('CF — cellIs / contains', () => {
  const no = emptyStats();

  it('toán tử số với ô chứa chuỗi dạng số', () => {
    assert.equal(cellMatches({ type: 'cellIs', op: '>', value: 3 }, '5', no), true);
    assert.equal(cellMatches({ type: 'cellIs', op: '>=', value: 5 }, 5, no), true);
    assert.equal(cellMatches({ type: 'cellIs', op: '<', value: 5 }, 4, no), true);
    assert.equal(cellMatches({ type: 'cellIs', op: '<=', value: 5 }, 4, no), true);
    assert.equal(cellMatches({ type: 'cellIs', op: '==', value: 5 }, '5', no), true);
    assert.equal(cellMatches({ type: 'cellIs', op: '=', value: 5 }, 5, no), true);
    assert.equal(cellMatches({ type: 'cellIs', op: '!=', value: 5 }, 6, no), true);
    assert.equal(cellMatches({ type: 'cellIs', op: '<>', value: 5 }, 6, no), true);
  });

  it('so sánh chuỗi khi một bên không phải số', () => {
    assert.equal(cellMatches({ type: 'cellIs', op: '>', value: 'apple' }, 'banana', no), true);
    assert.equal(cellMatches({ type: 'cellIs', op: '==', value: 'Abc' }, 'abc', no), false);
  });

  it('between / notBetween (không phụ thuộc thứ tự 2 giá trị)', () => {
    assert.equal(cellMatches({ type: 'cellIs', op: 'between', value: 10, value2: 1 }, 5, no), true);
    assert.equal(cellMatches({ type: 'cellIs', op: 'between', value: 1, value2: 10 }, 50, no), false);
    assert.equal(cellMatches({ type: 'cellIs', op: 'notBetween', value: 1, value2: 10 }, 50, no), true);
    assert.equal(cellMatches({ type: 'cellIs', op: 'between', value: 1, value2: 10 }, 'x', no), false);
  });

  it('contains / beginsWith / endsWith / empty / notEmpty', () => {
    assert.equal(cellMatches({ type: 'cellIs', op: 'contains', value: 'ELl' }, 'Hello', no), true);
    assert.equal(cellMatches({ type: 'cellIs', op: 'beginsWith', value: 'He' }, 'Hello', no), true);
    assert.equal(cellMatches({ type: 'cellIs', op: 'endsWith', value: 'lo' }, 'Hello', no), true);
    assert.equal(cellMatches({ type: 'cellIs', op: 'empty' }, '', no), true);
    assert.equal(cellMatches({ type: 'cellIs', op: 'empty' }, 0, no), false);
    assert.equal(cellMatches({ type: 'cellIs', op: 'notEmpty' }, null, no), false);
  });

  it('type "contains" (rule riêng) không phân biệt hoa thường', () => {
    assert.equal(cellMatches({ type: 'contains', value: 'abc' }, 'xxABC', no), true);
    assert.equal(cellMatches({ type: 'contains', value: 'abc' }, 'xyz', no), false);
  });

  it('custom luôn trả false ở tầng logic — caller đánh giá biểu thức', () => {
    assert.equal(cellMatches({ type: 'custom', expr: '{{ A1>1 }}' }, 5, no), false);
  });

  it('toán tử lạ -> không khớp', () => {
    assert.equal(cellMatches({ type: 'cellIs', op: '≈', value: 1 }, 1, no), false);
  });
});

// ============================================================
describe('CF — Trên/Dưới trung bình & Top/Bottom', () => {
  const st = S(1, 2, 3, 4, 100);   // avg 22, sd ~37.1

  it('top N bao cả giá trị đồng hạng', () => {
    const t = S(5, 5, 1, 2);
    assert.equal(isTopBottom(5, { type: 'top10', dir: 'top', val: 1 }, t), true);
    assert.equal(isTopBottom(2, { type: 'top10', dir: 'top', val: 1 }, t), false);
    assert.equal(isTopBottom(1, { type: 'top10', dir: 'bottom', val: 1 }, t), true);
    assert.equal(isTopBottom(5, { type: 'top10', dir: 'bottom', val: 1 }, t), false);
  });

  it('N vượt quá số ô -> lấy toàn vùng; rank mặc định 10', () => {
    const t = S(3, 7);
    assert.equal(isTopBottom(3, { type: 'top10', dir: 'top', val: 99 }, t), true);
    assert.equal(isTopBottom(3, { type: 'top10', dir: 'top' }, t), true);
  });

  it('top theo % dùng percentile', () => {
    assert.equal(isTopBottom(4, { type: 'top10', dir: 'top', percent: true, val: 50 }, st), true);
    assert.equal(isTopBottom(1, { type: 'top10', dir: 'top', percent: true, val: 50 }, st), false);
    assert.equal(isTopBottom(1, { type: 'top10', dir: 'bottom', percent: true, val: 50 }, st), true);
  });

  it('giá trị không số / vùng rỗng -> không khớp', () => {
    assert.equal(isTopBottom('x', { type: 'top10', val: 1 }, st), false);
    assert.equal(isTopBottom(1, { type: 'top10', val: 1 }, emptyStats()), false);
  });

  it('trên/dưới trung bình, tuỳ chọn theo độ lệch chuẩn', () => {
    assert.equal(isVsAverage(100, { type: 'average', dir: 'above' }, st), true);
    assert.equal(isVsAverage(1, { type: 'average', dir: 'above' }, st), false);
    assert.equal(isVsAverage(1, { type: 'average', dir: 'below' }, st), true);
    assert.equal(isVsAverage(22, { type: 'average', dir: 'equal' }, st), true);
    assert.equal(isVsAverage(100, { type: 'average', dir: 'above', stdevs: 3 }, st), false);
    assert.equal(isVsAverage(100, { type: 'average', dir: 'above', stdevs: 1 }, st), true);
    assert.equal(isVsAverage(22, { type: 'average', dir: 'above', inclusive: true }, st), true);
    assert.equal(isVsAverage(22, { type: 'average', dir: 'above' }, st), false);
    assert.equal(isVsAverage('x', { type: 'average', dir: 'above' }, st), false);
  });

  it('trùng / duy nhất, bỏ qua ô trống', () => {
    const t = S(2, 2, 3, '', null, 'a', 'A');
    assert.equal(isDuplicateKind(2, { type: 'duplicate', mode: 'duplicate' }, t), true);
    assert.equal(isDuplicateKind(3, { type: 'duplicate', mode: 'duplicate' }, t), false);
    assert.equal(isDuplicateKind(3, { type: 'duplicate', mode: 'unique' }, t), true);
    assert.equal(isDuplicateKind('a', { type: 'duplicate', mode: 'duplicate' }, t), true);
    assert.equal(isDuplicateKind('', { type: 'duplicate', mode: 'duplicate' }, t), false);
    assert.equal(isDuplicateKind(null, { type: 'duplicate', mode: 'unique' }, t), false);
  });
});

// ============================================================
describe('CF — thanh dữ liệu (dataBar)', () => {
  it('tỉ lệ 0..1 theo min/max tự động', () => {
    const st = S(0, 5, 10);
    assert.deepEqual(barSpan(0, { type: 'dataBar' }, st), { from: 0, to: 0 });
    assert.deepEqual(barSpan(10, { type: 'dataBar' }, st), { from: 0, to: 1 });
    assert.equal(Math.round(barSpan(5, { type: 'dataBar' }, st).to * 1000) / 1000, 0.5);
  });

  it('ngưỡng num cố định và clip ngoài khoảng', () => {
    const st = S(0, 10);
    const cond = { type: 'dataBar', min: { type: 'num', val: 2 }, max: { type: 'num', val: 8 } };
    assert.equal(barSpan(1, cond, st).to, 0);
    assert.equal(barSpan(20, cond, st).to, 1);
    assert.equal(barSpan(5, cond, st).to, 0.5);
  });

  it('có giá trị âm -> vẽ từ trục 0 (Excel)', () => {
    const st = S(-10, 0, 10);
    const s = barSpan(5, { type: 'dataBar' }, st);
    assert.equal(s.from, 0.5);
    assert.equal(s.to, 0.75);
    const neg = barSpan(-5, { type: 'dataBar' }, st);
    assert.equal(neg.from, 0.25);
    assert.equal(neg.to, 0.5);
  });

  it('không số / min==max -> xử lý an toàn', () => {
    assert.equal(barSpan('x', { type: 'dataBar' }, S(1, 2, 3)), null);
    assert.equal(barSpan(7, { type: 'dataBar' }, emptyStats()), null);
    const flat = S(4, 4);
    assert.deepEqual(barSpan(4, { type: 'dataBar' }, flat), { from: 0, to: 1 });
  });

  it('CSS gradient: bỏ qua ô độ rộng 0, cắt trong 0..100%', () => {
    assert.equal(barCss(null, '#000'), '');
    assert.equal(barCss({ from: 0, to: 0 }, '#000'), '');
    const css = barCss({ from: 0.2, to: 0.5 }, '#ff0000');
    assert.match(css, /^background-image:linear-gradient\(to right,/);
    assert.match(css, /20% 50%/);
    assert.match(css, /rgba\(255,0,0,0\)/);
    assert.equal(barCss({ from: -1, to: 2 }, '#000').includes('0% 100%'), true);
  });
});

// ============================================================
describe('CF — thang màu (colorScale)', () => {
  it('2 điểm: nội tuyến tính, kẹp ở biên', () => {
    const st = S(0, 100);
    const cond = { type: 'colorScale', stops: [{ type: 'min', color: '#000000' }, { type: 'max', color: '#ffffff' }] };
    assert.equal(scaleColorFor(0, cond, st), '#000000');
    assert.equal(scaleColorFor(100, cond, st), '#ffffff');
    assert.equal(scaleColorFor(-5, cond, st), '#000000');
    assert.equal(scaleColorFor(500, cond, st), '#ffffff');
    assert.equal(scaleColorFor(50, cond, st), '#808080');
  });

  it('3 điểm với ngưỡng percentile ở giữa', () => {
    const st = S(0, 50, 100);
    const cond = { type: 'colorScale', stops: [
      { type: 'min', color: '#ff0000' },
      { type: 'percentile', val: 50, color: '#ffff00' },
      { type: 'max', color: '#00ff00' }
    ] };
    assert.equal(scaleColorFor(50, cond, st), '#ffff00');
    assert.match(scaleColorFor(25, cond, st), /^#[0-9a-f]{6}$/);
  });

  it('thiếu điểm màu / giá trị không số -> null', () => {
    assert.equal(scaleColorFor(1, { type: 'colorScale', stops: [{ type: 'min', color: '#000000' }] }, S(1, 2)), null);
    assert.equal(scaleColorFor('x', { type: 'colorScale', stops: [{ type: 'min', color: '#000000' }, { type: 'max', color: '#ffffff' }] }, S(1, 2)), null);
  });

  it('giúp đỡ màu: parseHex/toHex/mixColor/rgbaOf an toàn', () => {
    assert.deepEqual(parseHex('#fff'), [255, 255, 255]);
    assert.deepEqual(parseHex('FF8800'), [255, 136, 0]);
    assert.equal(parseHex('red'), null);
    assert.equal(toHex([0, 128, 255]), '#0080ff');
    assert.equal(mixColor('#000000', '#ffffff', 0.25), '#404040');
    assert.equal(rgbaOf('#000000', 0.5), 'rgba(0,0,0,0.5)');
    assert.equal(rgbaOf('', 0.5), 'transparent');
  });
});

// ============================================================
describe('CF — bộ biểu tượng (iconSet)', () => {
  const st = S(0, 33, 67, 100);

  it('ngưỡng percent mặc định 0/33/67 -> 3 bậc', () => {
    assert.equal(iconIndexFor(0, { type: 'iconSet', set: '3Arrows' }, st), 0);
    assert.equal(iconIndexFor(50, { type: 'iconSet', set: '3Arrows' }, st), 1);
    assert.equal(iconIndexFor(100, { type: 'iconSet', set: '3Arrows' }, st), 2);
  });

  it('5 bậc dùng mặc định 0/20/40/60/80', () => {
    const c = { type: 'iconSet', set: '5Arrows' };
    assert.equal(iconIndexFor(0, c, st), 0);
    assert.equal(iconIndexFor(25, c, st), 1);
    assert.equal(iconIndexFor(100, c, st), 4);
  });

  it('gte=false -> ngưỡng là "lớn hơn" chứ không phải "lớn hơn hoặc bằng"', () => {
    const cond = { type: 'iconSet', set: '3Arrows', thresholds: [
      { type: 'num', val: 0 }, { type: 'num', val: 50, gte: false }, { type: 'num', val: 80 }
    ] };
    assert.equal(iconIndexFor(50, cond, st), 0);
    assert.equal(iconIndexFor(51, cond, st), 1);
    assert.equal(iconIndexFor(80, cond, st), 2);
  });

  it('reverse -> đảo bậc, số bậc không đổi', () => {
    const c = { type: 'iconSet', set: '3Arrows' };
    assert.equal(iconIndexFor(0, { ...c, reverse: true }, st), 2);
    assert.equal(iconIndexFor(100, { ...c, reverse: true }, st), 0);
  });

  it('ngưỡng công thức qua hooks', () => {
    const cond = { type: 'iconSet', set: '3Arrows', thresholds: [
      { type: 'formula', val: '0' }, { type: 'formula', val: '=A1' }, { type: 'formula', val: '=A1*2' }
    ] };
    const hooks = { evalFormula: (e) => (e === 'A1' ? 40 : e === 'A1*2' ? 80 : 0) };
    assert.equal(iconIndexFor(50, cond, st, hooks), 1);
    assert.equal(iconIndexFor(90, cond, st, hooks), 2);
  });

  it('không số / vùng rỗng -> null', () => {
    assert.equal(iconIndexFor('x', { type: 'iconSet' }, st), null);
    assert.equal(iconIndexFor(1, { type: 'iconSet' }, emptyStats()), null);
  });
});

// ============================================================
describe('CF — dịch tham chiếu tương đối cho rule công thức', () => {
  it('ô thường dịch theo cả hàng và cột', () => {
    assert.equal(shiftFormulaRefs('MOD(A1,2)=0', 2, 0), 'MOD(A3,2)=0');
    assert.equal(shiftFormulaRefs('A1>10', 0, 2), 'C1>10');
    assert.equal(shiftFormulaRefs('A1:B3>5', 1, 1), 'B2:C4>5');
  });

  it('$ giữ nguyên cột/hàng tuyệt đối', () => {
    assert.equal(shiftFormulaRefs('$A$1+A1', 3, 3), '$A$1+D4');
    assert.equal(shiftFormulaRefs('A$1', 5, 2), 'C$1');
    assert.equal(shiftFormulaRefs('$A1', 5, 2), '$A6');
  });

  it('không đụng chuỗi trong nháy, tên hàm và số mũ', () => {
    assert.equal(shiftFormulaRefs('A1="B2"', 1, 1), 'B2="B2"');
    assert.equal(shiftFormulaRefs('LOG10(A1)', 1, 0), 'LOG10(A2)');
    assert.equal(shiftFormulaRefs('1E1+A1', 1, 0), '1E1+A2');
    assert.equal(shiftFormulaRefs('SUM(B2:B9)>A1', 1, 1), 'SUM(C3:C10)>B2');
  });

  it('tham chiếu liên sheet vẫn dịch, vượt biên -> #REF!', () => {
    assert.equal(shiftFormulaRefs('Sheet2!A1+A1', 1, 1), 'Sheet2!B2+B2');
    assert.equal(shiftFormulaRefs('A1>0', -1, 0), '#REF!>0');
    assert.equal(shiftFormulaRefs('A1>0', 0, -1), '#REF!>0');
  });

  it('không có độ lệch / biểu thức rỗng -> giữ nguyên', () => {
    assert.equal(shiftFormulaRefs('A1+B2', 0, 0), 'A1+B2');
    assert.equal(shiftFormulaRefs('', 3, 3), '');
    assert.equal(shiftFormulaRefs(null, 3, 3), '');
  });
});

// ============================================================
describe('CF — mô tả rule cho Manage Rules', () => {
  it('một dòng tiếng Việt cho mỗi kiểu', () => {
    assert.equal(describeCond({ type: 'cellIs', op: '>', value: '3' }), '> 3');
    assert.equal(describeCond({ type: 'cellIs', op: 'between', value: 1, value2: 2 }), 'between 1 2');
    assert.match(describeCond({ type: 'contains', value: 'abc' }), /chứa "abc"/);
    assert.match(describeCond({ type: 'custom', expr: '{{ A1>1 }}' }), /công thức/);
    assert.match(describeCond({ type: 'top10', dir: 'bottom', val: 5, percent: true }), /Dưới 5%/);
    assert.match(describeCond({ type: 'average', dir: 'below', stdevs: 1 }), /Dưới trung bình 1 độ lệch chuẩn/);
    assert.equal(describeCond({ type: 'duplicate', mode: 'unique' }), 'giá trị duy nhất');
    assert.equal(describeCond({ type: 'dataBar' }), 'thanh dữ liệu');
    assert.equal(describeCond({ type: 'colorScale', stops: [1, 2, 3] }), 'thang 3 màu');
    assert.equal(describeCond({ type: 'iconSet', set: '5Rating' }), 'biểu tượng 5Rating');
  });

  it('rule kiểu lạ -> trả về type thô, không ném lỗi', () => {
    assert.equal(describeCond({ type: 'cell', op: '>', value: 1 }), '> 1');
    assert.equal(describeCond({}), '');
    assert.equal(describeCond(null), '');
  });
});

// ============================================================
describe('CF — CRUD rule trong workbook', () => {
  const mk = () => ({ conditionalFormats: [] });

  it('add sinh id, mặc định nối cuối, atTop đặt ưu tiên cao nhất', () => {
    const s = mk();
    const id1 = addConditionalFormat(s, { range: 'A1:A5', cond: { type: 'cellIs', op: '>', value: 1 } });
    const id2 = addConditionalFormat(s, { range: 'B1:B5', cond: { type: 'dataBar' } }, { atTop: true });
    assert.match(id1, /^cf-/);
    assert.notEqual(id1, id2);
    assert.deepEqual(s.conditionalFormats.map(f => f.id), [id2, id1]);
    const s2 = mk();
    addConditionalFormat(s2, { range: 'A1' });
    addConditionalFormat(s2, { range: 'B1' });
    assert.deepEqual(s2.conditionalFormats.map(f => f.range), ['A1', 'B1']);
  });

  it('update / remove / move', () => {
    const s = mk();
    const a = addConditionalFormat(s, { range: 'A1:A9', cond: { type: 'cellIs', op: '>', value: 1 } });
    const b = addConditionalFormat(s, { range: 'A1:A9', cond: { type: 'dataBar' } });
    assert.equal(updateConditionalFormat(s, a, { stopIfTrue: true }), true);
    assert.equal(s.conditionalFormats[0].stopIfTrue, true);
    assert.equal(s.conditionalFormats[0].range, 'A1:A9');
    assert.equal(updateConditionalFormat(s, 'cf-khong-co', {}), false);
    assert.equal(moveConditionalFormat(s, b, -1), true);
    assert.deepEqual(s.conditionalFormats.map(f => f.id), [b, a]);
    assert.equal(moveConditionalFormat(s, b, -1), false);   // đã ở đầu
    assert.equal(moveConditionalFormat(s, 'cf-khong-co', 1), false);
    removeConditionalFormat(s, a);
    assert.deepEqual(s.conditionalFormats.map(f => f.id), [b]);
  });

  it('không làm gì với sheet thiếu danh sách rule', () => {
    assert.equal(updateConditionalFormat({}, 'x', {}), false);
    assert.equal(moveConditionalFormat(null, 'x', 1), false);
    removeConditionalFormat({}, 'x');
    const s = mk();
    addConditionalFormat(s, { range: 'A1' });
    assert.equal(s.conditionalFormats.length, 1);
  });
});

// ============================================================
describe('CF — đánh giá rule theo ô (getFormatsForCell)', () => {
  const mkSheet = (rules) => ({ conditionalFormats: rules });
  const statSheet = {
    cells: { A1: 1, A2: 5, A3: 9 },
    conditionalFormats: []
  };

  it('chỉ trả rule có phạm vi chứa ô đang xét (toạ độ 0-based)', () => {
    const s = mkSheet([
      { id: 'x', range: 'A1:A3', cond: { type: 'cellIs', op: '>', value: 0 } },
      { id: 'y', range: 'C1:C3', cond: { type: 'cellIs', op: '>', value: 0 } },
      { id: 'z', range: '', cond: { type: 'cellIs', op: '>', value: 0 } }
    ]);
    assert.deepEqual(getFormatsForCell(s, 1, 0, 5, null).map(f => f.id), ['x']);
    assert.deepEqual(getFormatsForCell(s, 1, 2, 5, null).map(f => f.id), ['y']);
    assert.deepEqual(getFormatsForCell(s, 3, 0, 5, null), []);   // A4 ngoài phạm vi
  });

  it('rule một ô (legacy) cũng khớp', () => {
    const s = mkSheet([{ id: 's', range: 'B2', cond: { type: 'cellIs', op: '==', value: 5 } }]);
    assert.deepEqual(getFormatsForCell(s, 1, 1, 5, null).map(f => f.id), ['s']);
    assert.deepEqual(getFormatsForCell(s, 2, 1, 5, null), []);
  });

  it('nhiều rule cùng khớp giữ đúng thứ tự ưu tiên', () => {
    const s = mkSheet([
      { id: 'a', range: 'A1:A3', cond: { type: 'cellIs', op: '>', value: 0 }, style: {} },
      { id: 'b', range: 'A1:A3', cond: { type: 'cellIs', op: '<', value: 9 }, style: {} }
    ]);
    assert.deepEqual(getFormatsForCell(s, 0, 0, 5, null).map(f => f.id), ['a', 'b']);
  });

  it('stopIfTrue chặn rule ưu tiên thấp hơn (như Excel)', () => {
    const s = mkSheet([
      { id: 'a', range: 'A1:A3', cond: { type: 'cellIs', op: '>', value: 4 }, stopIfTrue: true },
      { id: 'b', range: 'A1:A3', cond: { type: 'cellIs', op: '<', value: 9 } }
    ]);
    assert.deepEqual(getFormatsForCell(s, 0, 0, 5, null).map(f => f.id), ['a']);
    assert.deepEqual(getFormatsForCell(s, 0, 0, 2, null).map(f => f.id), ['b']);
  });

  it('rule cần số liệu vùng nhận stats từ callback statsFor', () => {
    const s = mkSheet([{ id: 'd', range: 'A1:A3', cond: { type: 'top10', dir: 'top', val: 1 } }]);
    const cf = { statsFor: () => S(1, 5, 9) };
    assert.deepEqual(getFormatsForCell(s, 2, 0, 9, null, cf).map(f => f.id), ['d']);
    assert.deepEqual(getFormatsForCell(s, 0, 0, 1, null, cf), []);
    // không có statsFor -> rule bị bỏ qua, không ném lỗi
    assert.deepEqual(getFormatsForCell(s, 2, 0, 9, null), []);
  });

  it('custom: chỉ khớp khi evaluateFn trả true; lỗi biểu thức -> bỏ qua', () => {
    const s = mkSheet([{ id: 'c', range: 'A1:A3', cond: { type: 'custom', expr: '{{ MOD(A1,2)=0 }}' } }]);
    const even = (expr) => /MOD/.test(expr);
    assert.deepEqual(getFormatsForCell(s, 0, 0, 4, even).map(f => f.id), ['c']);
    assert.deepEqual(getFormatsForCell(s, 0, 0, 4, () => false), []);
    assert.deepEqual(getFormatsForCell(s, 0, 0, 4, () => { throw new Error('bad'); }), []);
    assert.deepEqual(getFormatsForCell(s, 0, 0, 4, null), []);
  });

  it('matchConditionalFormat trả descriptor cho custom và false khi thiếu stats', () => {
    assert.deepEqual(matchConditionalFormat({ cond: { type: 'custom', expr: '{{ A1 }}' } }, 1),
      { custom: true, expr: '{{ A1 }}' });
    assert.equal(matchConditionalFormat({ cond: { type: 'dataBar' } }, 5, null), false);
    assert.equal(matchConditionalFormat({ cond: { type: 'dataBar' } }, 5, S(1, 2, 3)), true);
    assert.equal(matchConditionalFormat({}, 5), false);
  });

  it('sheet không có conditionalFormats / giá trị null -> []', () => {
    assert.deepEqual(getFormatsForCell({}, 1, 1, 1, null), []);
    assert.deepEqual(getFormatsForCell(null, 1, 1, 1, null), []);
    assert.deepEqual(getFormatsForCell(statSheet, 1, 1, null, null), []);
  });
});
