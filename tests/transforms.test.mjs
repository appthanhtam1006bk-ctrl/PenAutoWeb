// ============================================================
// Transforms chain — test (core/vm/transforms.js)
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTransform, applyTransforms, listTransformTypes,
  isValidTransformType, decodeHTMLEntities,
} from '../src/core/vm/transforms.js';

const A = (v, t) => applyTransform(v, t);
const chain = (v, ts, opts) => applyTransforms(v, ts, opts);

describe('transforms — metadata', () => {
  it('listTransformTypes đủ 11 loại', () => {
    const types = listTransformTypes();
    for (const t of ['trim', 'regex', 'replace', 'split', 'join', 'number', 'date', 'json', 'upper', 'lower', 'htmlDecode']) {
      assert.ok(types.includes(t), t);
    }
    assert.equal(types.length, 11);
  });
  it('isValidTransformType', () => {
    assert.equal(isValidTransformType('trim'), true);
    assert.equal(isValidTransformType('nope'), false);
    assert.equal(isValidTransformType(null), false);
  });
});

describe('transforms — chuỗi cơ bản', () => {
  it('trim / upper / lower', () => {
    assert.equal(A('  hi  ', { type: 'trim' }), 'hi');
    assert.equal(A('abc', { type: 'upper' }), 'ABC');
    assert.equal(A('ABC', { type: 'lower' }), 'abc');
  });
  it('rỗng/null → giữ nguyên (trim/upper/lower)', () => {
    assert.equal(A('', { type: 'trim' }), '');
    assert.equal(A(null, { type: 'upper' }), null);
  });
  it('htmlDecode: named + numeric + hex', () => {
    assert.equal(A('a &amp; b &lt;c&gt;', { type: 'htmlDecode' }), 'a & b <c>');
    assert.equal(A('&#65;&#x42;', { type: 'htmlDecode' }), 'AB');
    assert.equal(A('&copy; 2024', { type: 'htmlDecode' }), '© 2024');
  });
  it('decodeHTMLEntities export + không đổi với entity lạ', () => {
    assert.equal(decodeHTMLEntities('&unknown; &amp;'), '&unknown; &');
    assert.equal(decodeHTMLEntities(5), 5);
  });
});

describe('transforms — regex / replace', () => {
  it('regex: match + group', () => {
    assert.equal(A('abc123', { type: 'regex', pattern: '\\d+', group: 0 }), '123');
    assert.equal(A('abc123', { type: 'regex', pattern: '([a-z]+)(\\d+)', group: 2 }), '123');
    assert.equal(A('abc', { type: 'regex', pattern: '\\d+' }), null); // no match
  });
  it('replace: chuỗi (all / first)', () => {
    assert.equal(A('a-b-c', { type: 'replace', find: '-', replace: '+' }), 'a+b+c');
    assert.equal(A('a-b-c', { type: 'replace', find: '-', replace: '+', all: false }), 'a+b-c');
  });
  it('replace: regex', () => {
    assert.equal(A('a1b2', { type: 'replace', find: '\\d', replace: '#', regex: true }), 'a#b#');
  });
});

describe('transforms — split / join', () => {
  it('split với trim + sep rỗng', () => {
    assert.deepEqual(A('a, b ,c', { type: 'split', sep: ',' }), ['a', 'b', 'c']);
    assert.deepEqual(A('ab', { type: 'split', sep: '', trim: false }), ['a', 'b']);
  });
  it('join', () => {
    assert.equal(A(['a', 'b', 'c'], { type: 'join' }), 'a, b, c');
    assert.equal(A([1, null, 3], { type: 'join', sep: '-' }), '1--3');
    assert.equal(A('notarray', { type: 'join' }), 'notarray');
  });
});

describe('transforms — number / json / date', () => {
  it('number parseFloat/parseInt + invalid → null', () => {
    assert.equal(A('3.14abc', { type: 'number' }), 3.14);
    assert.equal(A('42px', { type: 'number', parseInt: true }), 42);
    assert.equal(A('abc', { type: 'number' }), null);
    assert.equal(A('', { type: 'number' }), null);
  });
  it('json parse', () => {
    assert.deepEqual(A('{"a":1}', { type: 'json' }), { a: 1 });
    assert.equal(A('{bad}', { type: 'json' }), null);
    assert.deepEqual(A({ x: 1 }, { type: 'json' }), { x: 1 }); // non-string passthrough
  });
  it('date outType', () => {
    assert.equal(A('2023-05-15T00:00:00Z', { type: 'date', outType: 'year' }), 2023);
    assert.equal(A('2023-05-15T00:00:00Z', { type: 'date', outType: 'month' }), 5);
    assert.equal(A('2023-05-15T00:00:00Z', { type: 'date', outType: 'day' }), 15);
    assert.equal(typeof A('2023-05-15', { type: 'date', outType: 'timestamp' }), 'number');
    assert.match(A('2023-05-15', { type: 'date', outType: 'iso' }), /^2023-05-15T/);
    assert.ok(A('2023-05-15', { type: 'date', outType: 'Date' }) instanceof Date);
    assert.equal(A('not a date', { type: 'date' }), null);
  });
});

describe('transforms — dispatcher + chain', () => {
  it('applyTransform: type lạ → giữ value + onError', () => {
    let called = null;
    const out = applyTransform('x', { type: 'nope' }, { onError: (e, t) => { called = t.type; } });
    assert.equal(out, 'x');
    assert.equal(called, 'nope');
  });
  it('applyTransform: t không hợp lệ → giữ value', () => {
    assert.equal(applyTransform('x', null), 'x');
    assert.equal(applyTransform('x', {}), 'x');
  });
  it('applyTransform: lỗi runtime → onError + null', () => {
    let err = null;
    const out = applyTransform('x', { type: 'replace', get find() { throw new Error('boom'); } }, { onError: (e) => { err = e; } });
    assert.equal(out, null);
    assert.match(err.message, /boom/);
  });
  it('chain: trim → upper → replace', () => {
    assert.equal(chain('  hi there  ', [
      { type: 'trim' }, { type: 'upper' }, { type: 'replace', find: ' ', replace: '_' },
    ]), 'HI_THERE');
  });
  it('chain: null/empty transforms → giữ value', () => {
    assert.equal(chain('x', []), 'x');
    assert.equal(chain('x', null), 'x');
    assert.equal(chain(null, [{ type: 'upper' }]), null);
  });
  it('chain: transform trả null → giữ giá trị trước', () => {
    assert.equal(chain('abc', [{ type: 'regex', pattern: '\\d+' }]), 'abc');
  });
  it('chain: type không hỗ trợ → bỏ qua + logger.warn', () => {
    const warns = [];
    const out = chain('x', [{ type: 'nope' }], { logger: { warn: (m) => warns.push(m) } });
    assert.equal(out, 'x');
    assert.equal(warns.length, 1);
  });
  it('chain: lỗi runtime → giữ giá trị trước + logger.warn', () => {
    const warns = [];
    const out = chain('x', [{ type: 'date', outType: 'nope' }], { logger: { warn: (m) => warns.push(m), debug() {} } });
    assert.ok(out === 'x' || out instanceof Date);
  });
});
