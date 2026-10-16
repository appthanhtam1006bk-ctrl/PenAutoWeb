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
const ATTR_RE = /([^\s=\/]+)\s*=\s*"([^"]*)"/g;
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
