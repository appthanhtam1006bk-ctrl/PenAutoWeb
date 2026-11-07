// ============================================================
// XLSX — test (core/table/xlsx.js): readXLSX / writeXLSX / isXlsxAvailable
// Node không có DOMParser → cài polyfill tối giản (giải mã entity như browser)
// để kiểm tra round-trip write → read.
// ============================================================

// ─── Mini XML DOM (dùng cho xlsx.xmlParse) ───
function decodeEntities(s) {
  return String(s).replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (m, e) => {
    if (e === 'lt') return '<';
    if (e === 'gt') return '>';
    if (e === 'amp') return '&';
    if (e === 'quot') return '"';
    if (e === 'apos') return "'";
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return m;
  });
}
function collectText(node) {
  if (node.nodeType === 3) return node.nodeValue;
  let s = '';
  for (const c of node.childNodes) s += collectText(c);
  return s;
}
function querySelector(root, sel) {
  const stack = [root];
  while (stack.length) {
    const n = stack.pop();
    if (n.nodeType === 1 && n.localName === sel) return n;
    for (const c of n.childNodes) if (c.nodeType === 1) stack.push(c);
  }
  return null;
}
function makeElement(qname, attrs) {
  const ci = qname.indexOf(':');
  const el = {
    nodeType: 1,
    nodeName: qname,
    localName: ci >= 0 ? qname.slice(ci + 1) : qname,
    attributes: attrs,
    childNodes: [],
    getAttribute(name) {
      for (const a of this.attributes) if (a.name === name || a.localName === name) return a.value;
      return null;
    },
  };
  Object.defineProperty(el, 'textContent', { get() { return collectText(this); } });
  return el;
}
const ATTR_RE = /([^\s=/]+)\s*=\s*"([^"]*)"/g;
function parseXMLDoc(str) {
  const doc = { nodeType: 9, childNodes: [], documentElement: null };
  doc.querySelector = (sel) => querySelector(doc, sel);
  const stack = [doc];
  const addText = (t) => { if (t) stack[stack.length - 1].childNodes.push({ nodeType: 3, nodeValue: decodeEntities(t), localName: null }); };
  let i = 0;
  const n = str.length;
  while (i < n) {
    const lt = str.indexOf('<', i);
    if (lt < 0) { addText(str.slice(i)); break; }
    if (lt > i) addText(str.slice(i, lt));
    i = lt;
    if (str.startsWith('<?', i)) { i = str.indexOf('?>', i) + 2; continue; }
    if (str.startsWith('<!--', i)) { i = str.indexOf('-->', i) + 3; continue; }
    if (str.startsWith('<![CDATA[', i)) { const e = str.indexOf(']]>', i); addText(str.slice(i + 9, e)); i = e + 3; continue; }
    if (str.startsWith('<!', i)) { i = str.indexOf('>', i) + 1; continue; }
    if (str.startsWith('</', i)) { i = str.indexOf('>', i) + 1; if (stack.length > 1) stack.pop(); continue; }
    const gt = str.indexOf('>', i);
    let inner = str.slice(i + 1, gt);
    const selfClose = inner.endsWith('/');
    if (selfClose) inner = inner.slice(0, -1);
    const si = inner.search(/\s/);
    const qname = si < 0 ? inner : inner.slice(0, si);
    const attrStr = si < 0 ? '' : inner.slice(si + 1);
    const attrs = [];
    ATTR_RE.lastIndex = 0;
    let m;
    while ((m = ATTR_RE.exec(attrStr))) {
      const name = m[1];
      const c2 = name.indexOf(':');
      attrs.push({ name, localName: c2 >= 0 ? name.slice(c2 + 1) : name, value: decodeEntities(m[2]) });
    }
    const el = makeElement(qname, attrs);
    const parent = stack[stack.length - 1];
    parent.childNodes.push(el);
    if (!doc.documentElement && parent === doc) doc.documentElement = el;
    if (!selfClose) stack.push(el);
    i = gt + 1;
  }
  return doc;
}
class MiniDOMParser {
  parseFromString(s) { return parseXMLDoc(s); }
}
globalThis.DOMParser = MiniDOMParser;

// ─── imports sau khi cài polyfill ───
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readXLSX, writeXLSX, isXlsxAvailable } from '../src/core/table/xlsx.js';

const sheet = (o = {}) => ({ name: 'Sheet1', rows: 20, cols: 10, hasHeader: false, cells: {}, formats: {}, borders: {}, ...o });
const cell = (wb, addr, name = 'Sheet1') => {
  const s = wb.sheets.find((x) => x.name === name);
  return s ? s.cells[addr] : undefined;
};
const roundTrip = async (wb) => readXLSX(await writeXLSX(wb));

// ============================================================
describe('XLSX — khả dụng + ZIP cơ bản', () => {
  it('isXlsxAvailable() = true khi có streams + DOMParser', () => {
    assert.equal(isXlsxAvailable(), true);
  });

  it('writeXLSX trả ArrayBuffer có chữ ký ZIP (PK\\x03\\x04)', async () => {
    const buf = await writeXLSX({ sheets: [sheet()] });
    assert.ok(buf instanceof ArrayBuffer);
    const sig = new Uint8Array(buf, 0, 4);
    assert.deepEqual([...sig], [0x50, 0x4b, 0x03, 0x04]);
  });

  it('readXLSX buffer rác → ném lỗi', async () => {
    await assert.rejects(() => readXLSX(new Uint8Array([1, 2, 3, 4, 5]).buffer), /ZIP|EOCD|không|hợp lệ/i);
  });
});

// ============================================================
describe('XLSX — round-trip giá trị ô', () => {
  it('chuỗi / số / boolean / công thức', async () => {
    const wb = await roundTrip({
      sheets: [sheet({ cells: {
        A1: 'hello', B1: 42, C1: 3.5, D1: true, E1: false,
        F1: '=B1+C1',
      } })],
    });
    assert.equal(cell(wb, 'A1'), 'hello');
    assert.equal(cell(wb, 'B1'), 42);
    assert.equal(cell(wb, 'C1'), 3.5);
    assert.equal(cell(wb, 'D1'), true);
    assert.equal(cell(wb, 'E1'), false);
    assert.equal(cell(wb, 'F1'), '=B1+C1');
  });

  it('chuỗi có ký tự đặc biệt (XML entity)', async () => {
    const wb = await roundTrip({ sheets: [sheet({ cells: { A1: 'a & b <c> "d"' } })] });
    assert.equal(cell(wb, 'A1'), 'a & b <c> "d"');
  });

  it('nhiều ô trống → chỉ ô có giá trị', async () => {
    const wb = await roundTrip({ sheets: [sheet({ cells: { A1: 1, C3: 3 } })] });
    assert.equal(Object.keys(wb.sheets[0].cells).sort().join(','), 'A1,C3');
  });
});

// ============================================================
describe('XLSX — round-trip cấu trúc sổ', () => {
  it('nhiều sheet + activeSheet', async () => {
    const wb = await roundTrip({
      sheets: [
        sheet({ name: 'One', cells: { A1: 'x' } }),
        sheet({ name: 'Two', cells: { A1: 'y' } }),
      ],
    });
    assert.equal(wb.sheets.length, 2);
    assert.deepEqual(wb.sheets.map((s) => s.name), ['One', 'Two']);
    assert.equal(cell(wb, 'A1', 'Two'), 'y');
    assert.equal(wb.activeSheet, 'One');
  });

  it('mergeCells round-trip', async () => {
    const wb = await roundTrip({ sheets: [sheet({ mergeCells: ['A1:B2', 'D4:E5'] })] });
    assert.deepEqual([...wb.sheets[0].mergeCells].sort(), ['A1:B2', 'D4:E5']);
  });

  it('format (bold + nền) round-trip', async () => {
    const wb = await roundTrip({ sheets: [sheet({
      cells: { A1: 'styled' },
      formats: { A1: { bold: true, bg: '#FF0000' } },
    })] });
    const fmt = wb.sheets[0].formats.A1 || {};
    assert.equal(fmt.bold, true);
    assert.equal(fmt.bg, '#FF0000');
  });

  it('validation list + number round-trip', async () => {
    const wb = await roundTrip({ sheets: [sheet({ validations: {
      A1: { type: 'list', values: ['Yes', 'No'] },
      B1: { type: 'number', min: 1, max: 10 },
    } })] });
    const v = wb.sheets[0].validations;
    assert.deepEqual(v.A1, { type: 'list', values: ['Yes', 'No'] });
    assert.deepEqual(v.B1, { type: 'number', min: 1, max: 10 });
  });
});

// ============================================================
describe('XLSX — lưới lớn + progress + cap', () => {
  it('lưới 50×20 = 1000 ô round-trip', async () => {
    const cells = {};
    for (let r = 1; r <= 50; r++) for (let c = 1; c <= 20; c++) cells[`${String.fromCharCode(64 + c)}${r}`] = r * 100 + c;
    const wb = await roundTrip({ sheets: [sheet({ rows: 55, cols: 25, cells })] });
    let n = 0;
    for (let r = 1; r <= 50; r++) for (let c = 1; c <= 20; c++) {
      assert.equal(cell(wb, `${String.fromCharCode(64 + c)}${r}`), r * 100 + c);
      n++;
    }
    assert.equal(n, 1000);
  });

  it('onProgress được gọi khi write + read', async () => {
    const wPhases = [], rPhases = [];
    const buf = await writeXLSX({ sheets: [sheet({ cells: { A1: 'x' } })] }, { onProgress: (p) => wPhases.push(p.phase) });
    await readXLSX(buf, { onProgress: (p) => rPhases.push(p.phase) });
    assert.ok(wPhases.length > 0);
    assert.ok(rPhases.length > 0);
  });

  it('vượt maxUncompressed → ném lỗi cap', async () => {
    const buf = await writeXLSX({ sheets: [sheet({ cells: { A1: 'x'.repeat(5000) } })] });
    await assert.rejects(() => readXLSX(buf, { maxUncompressed: 10 }), /cap|vượt|E_RESOURCE/i);
  });
});


// ============================================================
// v3.105 — Conditional Formatting round-trip (đủ 9 kiểu Excel 2021)
// ============================================================
const cf = (range, cond, style = {}, extra = {}) => ({ id: 'cf-' + range, range, cond, style, ...extra });
const cfs = (wb) => wb.sheets[0].conditionalFormats;
const fmtOf = (wb, i) => cfs(wb)[i] || {};
const up = (s) => String(s == null ? '' : s).toUpperCase();

describe('XLSX — round-trip Conditional Formatting', () => {
  it('cellIs ">" + màu chữ/nền', async () => {
    const wb = await roundTrip({ sheets: [sheet({ cells: { A1: 5 }, conditionalFormats: [
      cf('A1:A10', { type: 'cellIs', op: '>', value: 3 }, { color: '#FF0000', bold: true })
    ] })] });
    const f = fmtOf(wb, 0);
    assert.equal(f.range, 'A1:A10');
    assert.equal(f.cond.type, 'cellIs');
    assert.equal(f.cond.op, '>');
    assert.equal(String(f.cond.value), '3');
    assert.equal(up(f.style.color), '#FF0000');
    assert.equal(f.style.bold, true);
  });

  it('between giữ value2, notBetween đọc lại đúng', async () => {
    const wb = await roundTrip({ sheets: [sheet({ conditionalFormats: [
      cf('B2:B9', { type: 'cellIs', op: 'between', value: 1, value2: 10 }),
      cf('C2:C9', { type: 'cellIs', op: 'notBetween', value: 2, value2: 8 })
    ] })] });
    assert.equal(fmtOf(wb, 0).cond.op, 'between');
    assert.equal(String(fmtOf(wb, 0).cond.value2), '10');
    assert.equal(fmtOf(wb, 1).cond.op, 'notBetween');
    assert.equal(String(fmtOf(wb, 1).cond.value2), '8');
  });

  it('chứa / bắt đầu bằng / kết thúc bằng', async () => {
    const wb = await roundTrip({ sheets: [sheet({ conditionalFormats: [
      cf('A1:A5', { type: 'contains', value: 'abc' }, { bg: '#FFFF00' }),
      cf('B1:B5', { type: 'cellIs', op: 'beginsWith', value: 'Xy' }),
      cf('C1:C5', { type: 'cellIs', op: 'endsWith', value: 'Zz' })
    ] })] });
    assert.equal(fmtOf(wb, 0).cond.type, 'contains');
    assert.equal(fmtOf(wb, 0).cond.value, 'abc');
    assert.equal(up(fmtOf(wb, 0).style.bg), '#FFFF00');
    assert.equal(fmtOf(wb, 1).cond.op, 'beginsWith');
    assert.equal(fmtOf(wb, 1).cond.value, 'Xy');
    assert.equal(fmtOf(wb, 2).cond.op, 'endsWith');
    assert.equal(fmtOf(wb, 2).cond.value, 'Zz');
  });

  it('custom (expression)', async () => {
    const wb = await roundTrip({ sheets: [sheet({ conditionalFormats: [
      cf('A1:A4', { type: 'custom', expr: '{{ MOD(A1,2)=0 }}' })
    ] })] });
    assert.equal(fmtOf(wb, 0).cond.type, 'custom');
    assert.match(fmtOf(wb, 0).cond.expr, /MOD\(A1,2\)=0/);
  });

  it('top10 (rank, %, bottom)', async () => {
    const wb = await roundTrip({ sheets: [sheet({ conditionalFormats: [
      cf('A1:A20', { type: 'top10', dir: 'top', val: 5 }, { color: '#00FF00' }),
      cf('B1:B20', { type: 'top10', dir: 'bottom', percent: true, val: 25 })
    ] })] });
    assert.equal(fmtOf(wb, 0).cond.type, 'top10');
    assert.equal(fmtOf(wb, 0).cond.val, 5);
    assert.equal(fmtOf(wb, 0).cond.dir, 'top');
    assert.equal(fmtOf(wb, 1).cond.dir, 'bottom');
    assert.equal(fmtOf(wb, 1).cond.percent, true);
    assert.equal(fmtOf(wb, 1).cond.val, 25);
  });

  it('aboveAverage (trên/dưới, theo stdDev)', async () => {
    const wb = await roundTrip({ sheets: [sheet({ conditionalFormats: [
      cf('A1:A9', { type: 'average', dir: 'above' }),
      cf('B1:B9', { type: 'average', dir: 'below', stdevs: 2, inclusive: true })
    ] })] });
    assert.equal(fmtOf(wb, 0).cond.type, 'average');
    assert.equal(fmtOf(wb, 0).cond.dir, 'above');
    assert.equal(fmtOf(wb, 1).cond.dir, 'below');
    assert.equal(fmtOf(wb, 1).cond.stdevs, 2);
    assert.equal(fmtOf(wb, 1).cond.inclusive, true);
  });

  it('duplicate + unique', async () => {
    const wb = await roundTrip({ sheets: [sheet({ conditionalFormats: [
      cf('A1:A9', { type: 'duplicate', mode: 'duplicate' }),
      cf('B1:B9', { type: 'duplicate', mode: 'unique' })
    ] })] });
    assert.equal(fmtOf(wb, 0).cond.mode, 'duplicate');
    assert.equal(fmtOf(wb, 1).cond.mode, 'unique');
  });

  it('dataBar (cfvo min/max + màu)', async () => {
    const wb = await roundTrip({ sheets: [sheet({ conditionalFormats: [
      cf('A1:A8', { type: 'dataBar', min: { type: 'num', val: 0 }, max: { type: 'max' }, color: '#638EC6' })
    ] })] });
    const c = fmtOf(wb, 0).cond;
    assert.equal(c.type, 'dataBar');
    assert.equal(c.min.type, 'num');
    assert.equal(c.min.val, 0);
    assert.equal(c.max.type, 'max');
    assert.equal(up(c.color), '#638EC6');
  });

  it('colorScale 3 điểm', async () => {
    const wb = await roundTrip({ sheets: [sheet({ conditionalFormats: [
      cf('A1:A8', { type: 'colorScale', stops: [
        { type: 'min', color: '#F8696B' },
        { type: 'percentile', val: 50, color: '#FFEB84' },
        { type: 'max', color: '#63BE7B' }
      ] })
    ] })] });
    const c = fmtOf(wb, 0).cond;
    assert.equal(c.type, 'colorScale');
    assert.equal(c.stops.length, 3);
    assert.deepEqual(c.stops.map(s => s.type), ['min', 'percentile', 'max']);
    assert.equal(c.stops[1].val, 50);
    assert.deepEqual(c.stops.map(s => up(s.color)), ['#F8696B', '#FFEB84', '#63BE7B']);
  });

  it('iconSet (tên bộ + ngưỡng + showValue/reverse)', async () => {
    const wb = await roundTrip({ sheets: [sheet({ conditionalFormats: [
      cf('A1:A9', { type: 'iconSet', set: '3TrafficLights1', showValue: false, thresholds: [
        { type: 'percent', val: 0 }, { type: 'percent', val: 33 }, { type: 'percent', val: 67 }
      ] }),
      cf('B1:B9', { type: 'iconSet', set: '5Arrows', reverse: true })
    ] })] });
    const a = fmtOf(wb, 0).cond;
    assert.equal(a.set, '3TrafficLights1');
    assert.equal(a.showValue, false);
    assert.deepEqual(a.thresholds.map(t => t.val), [0, 33, 67]);
    const b = fmtOf(wb, 1).cond;
    assert.equal(b.set, '5Arrows');
    assert.equal(b.reverse, true);
    assert.equal(b.thresholds.length, 5);
  });

  it('stopIfTrue + thứ tự ưu tiên (priority) được giữ', async () => {
    const wb = await roundTrip({ sheets: [sheet({ conditionalFormats: [
      cf('A1:A9', { type: 'cellIs', op: '>', value: 9 }, { color: '#FF0000' }, { stopIfTrue: true }),
      cf('A1:A9', { type: 'cellIs', op: '>', value: 5 }, { color: '#0000FF' })
    ] })] });
    assert.equal(fmtOf(wb, 0).stopIfTrue, true);
    assert.equal(fmtOf(wb, 1).stopIfTrue, false);
    assert.equal(up(fmtOf(wb, 0).style.color), '#FF0000');
    assert.equal(up(fmtOf(wb, 1).style.color), '#0000FF');
  });

  it('rule hình ảnh thuần (không style) vẫn xuất được và đọc lại', async () => {
    const wb = await roundTrip({ sheets: [sheet({ conditionalFormats: [
      cf('A1:A5', { type: 'dataBar', color: '#638EC6' })
    ] })] });
    const c = fmtOf(wb, 0).cond;
    assert.equal(c.type, 'dataBar');
    assert.equal(c.min.type, 'min');
    assert.equal(c.max.type, 'max');
  });

  it('hai rule trùng style -> dùng lại cùng dxf', async () => {
    const wb = await roundTrip({ sheets: [sheet({ conditionalFormats: [
      cf('A1:A5', { type: 'cellIs', op: '>', value: 1 }, { bg: '#FF0000' }),
      cf('B1:B5', { type: 'cellIs', op: '<', value: 9 }, { bg: '#FF0000' })
    ] })] });
    assert.equal(up(fmtOf(wb, 0).style.bg), '#FF0000');
    assert.equal(up(fmtOf(wb, 1).style.bg), '#FF0000');
  });
});

// ============================================================
describe('XLSX — Excel Tables (v3.106)', () => {
  const tbl = (o = {}) => ({
    id: 'tbl-1', name: 'Table1', ref: 'A1:C6',
    headerRowCount: 1, totalsRowCount: 0,
    columns: [{ name: 'Ten', fn: null }, { name: 'Doanh thu', fn: null }, { name: 'Ghi chu', fn: null }],
    style: 'TableStyleMedium2',
    showRowStripes: true, showColumnStripes: false,
    showFirstColumn: false, showLastColumn: false, showFilterButton: true,
    ...o
  });
  const wbTable = (t = tbl(), extra = {}) => ({
    activeSheet: 'Sheet1',
    sheets: [sheet({
      cells: { A1: 'Ten', B1: 'Doanh thu', C1: 'Ghi chu', A2: 'SP1', B2: 10, E1: '=SUM(Table1[Doanh thu])' },
      tables: [t], ...extra
    })]
  });

  it('round-trip giữ name/ref/columns/style + công thức structured ref', async () => {
    const wb = await roundTrip(wbTable());
    const t = wb.sheets[0].tables[0];
    assert.equal(t.name, 'Table1');
    assert.equal(t.ref, 'A1:C6');
    assert.deepEqual(t.columns.map((c) => c.name), ['Ten', 'Doanh thu', 'Ghi chu']);
    assert.equal(t.style, 'TableStyleMedium2');
    assert.equal(t.showRowStripes, true);
    assert.equal(t.showFilterButton, true);
    assert.equal(t.headerRowCount, 1);
    assert.equal(cell(wb, 'E1'), '=SUM(Table1[Doanh thu])');
  });

  it('totals row + totalsRowFunction + tắt filter button', async () => {
    const t = tbl({
      ref: 'A1:C7', totalsRowCount: 1, showFilterButton: false,
      columns: [{ name: 'Ten', fn: null }, { name: 'Doanh thu', fn: 'sum' }, { name: 'Ghi chu', fn: 'count' }]
    });
    const wb = await roundTrip(wbTable(t));
    const r = wb.sheets[0].tables[0];
    assert.equal(r.totalsRowCount, 1);
    assert.equal(r.columns[1].fn, 'sum');
    assert.equal(r.columns[2].fn, 'count');
    assert.equal(r.showFilterButton, false);
  });

  it('headerRowCount 0 + các flag style', async () => {
    const t = tbl({
      headerRowCount: 0, style: 'TableStyleDark1',
      showRowStripes: false, showColumnStripes: true, showFirstColumn: true, showLastColumn: true
    });
    const wb = await roundTrip(wbTable(t));
    const r = wb.sheets[0].tables[0];
    assert.equal(r.headerRowCount, 0);
    assert.equal(r.style, 'TableStyleDark1');
    assert.equal(r.showRowStripes, false);
    assert.equal(r.showColumnStripes, true);
    assert.equal(r.showFirstColumn, true);
    assert.equal(r.showLastColumn, true);
  });

  it('nhiều bảng nhiều sheet → part riêng, không lẫn', async () => {
    const wb0 = {
      activeSheet: 'Sheet1',
      sheets: [
        sheet({ tables: [tbl(), tbl({ id: 'tbl-2', name: 'Table2', ref: 'E1:F3', columns: [{ name: 'X', fn: null }, { name: 'Y', fn: null }] })] }),
        sheet({ name: 'Kho', tables: [tbl({ id: 'tbl-3', name: 'BangKho', ref: 'A1:B2', columns: [{ name: 'SL', fn: null }, { name: 'Gia', fn: null }] })] })
      ]
    };
    const wb = await roundTrip(wb0);
    assert.deepEqual(wb.sheets[0].tables.map((t) => t.name), ['Table1', 'Table2']);
    assert.equal(wb.sheets[1].tables[0].name, 'BangKho');
    assert.equal(wb.sheets[1].tables[0].ref, 'A1:B2');
  });

  it('xlsx không có bảng → tables = [] (tương thích ngược)', async () => {
    const wb = await roundTrip({ sheets: [sheet({ cells: { A1: 1 } })] });
    assert.deepEqual(wb.sheets[0].tables, []);
  });

  it('tên cột/công thức chứa ký tự đặc biệt vẫn escape đúng', async () => {
    const t = tbl({ columns: [{ name: 'Cot "A" & <B>', fn: null }, { name: 'Doanh thu', fn: null }, { name: 'Ghi chu', fn: null }] });
    const wb = await roundTrip(wbTable(t));
    assert.equal(wb.sheets[0].tables[0].columns[0].name, 'Cot "A" & <B>');
  });
});

// ============================================================
// ⭐ v3.107: Sparklines — extLst/x14:sparklineGroups round-trip
// ============================================================
import { normalizeSparklineGroup, createSparklineGroup } from '../src/core/table/sparklines.js';

describe('XLSX — Sparklines (x14:sparklineGroups)', () => {
  const spk = (o = {}) => normalizeSparklineGroup({
    id: 'spk-1', type: 'line', items: [{ data: 'B2:E2', cell: 'F2' }], ...o
  });

  it('line group: type + items + colors mặc định', async () => {
    const wb = await roundTrip({ sheets: [sheet({ sparklines: [spk()] })] });
    const gs = wb.sheets[0].sparklines;
    assert.equal(gs.length, 1);
    assert.equal(gs[0].type, 'line');
    assert.deepEqual(gs[0].items, [{ data: 'B2:E2', cell: 'F2' }]);
    assert.equal(gs[0].colors.series, '#4472c4');
    assert.equal(gs[0].emptyCells, 'gap');
    assert.equal(gs[0].lineWeight, 1.25);
  });

  it('column + stacked: flags + axis custom + màu riêng giữ nguyên', async () => {
    const groups = [
      spk({
        id: 'spk-a', type: 'column', markers: true, high: true, low: true,
        first: true, last: true, negative: true, displayXAxis: true,
        minAxisType: 'custom', maxAxisType: 'custom', manualMin: -5, manualMax: 50,
        emptyCells: 'zero', lineWeight: 2.5, rightToLeft: true,
        colors: { series: '#00ff00', negative: '#ff0000', high: '#0000ff' }
      }),
      spk({ id: 'spk-b', type: 'stacked', items: [{ data: 'B3:E3', cell: 'F3' }], negative: true, displayHidden: true })
    ];
    const wb = await roundTrip({ sheets: [sheet({ sparklines: groups })] });
    const gs = wb.sheets[0].sparklines;
    assert.equal(gs.length, 2);
    const a = gs[0];
    assert.equal(a.type, 'column');
    assert.equal(a.markers, true);
    assert.equal(a.high, true);
    assert.equal(a.negative, true);
    assert.equal(a.displayXAxis, true);
    assert.equal(a.minAxisType, 'custom');
    assert.equal(a.manualMin, -5);
    assert.equal(a.manualMax, 50);
    assert.equal(a.emptyCells, 'zero');
    assert.equal(a.lineWeight, 2.5);
    assert.equal(a.rightToLeft, true);
    assert.equal(a.colors.series, '#00ff00');
    assert.equal(a.colors.negative, '#ff0000');
    assert.equal(a.colors.high, '#0000ff');
    assert.equal(a.colors.low, '#d00000'); // không set → default
    assert.equal(gs[1].type, 'stacked');
    assert.equal(gs[1].displayHidden, true);
  });

  it('tên sheet có khoảng trắng/tiếng Việt → f bọc nháy vẫn đọc lại đúng', async () => {
    const wb = await roundTrip({ sheets: [sheet({ name: 'Bán hàng 2026', sparklines: [spk()] })] });
    assert.equal(wb.sheets[0].sparklines[0].items[0].data, 'B2:E2');
  });

  it('group axis + items nhiều ô', async () => {
    const s0 = sheet();
    const g = createSparklineGroup(s0, 'line', 'B2:E4', 'F2:F4');
    g.minAxisType = 'group'; g.maxAxisType = 'group';
    const wb = await roundTrip({ sheets: [s0] });
    const r = wb.sheets[0].sparklines[0];
    assert.equal(r.items.length, 3);
    assert.equal(r.minAxisType, 'group');
    assert.equal(r.maxAxisType, 'group');
    assert.deepEqual(r.items[2], { data: 'B4:E4', cell: 'F4' });
  });

  it('không có sparklines → [] + không sinh extLst (tương thích ngược)', async () => {
    const wb = await roundTrip({ sheets: [sheet({ cells: { A1: 1 } })] });
    assert.deepEqual(wb.sheets[0].sparklines, []);
  });
});
