// ============================================================
// VM — TƯƠNG THÍCH NGƯỢC: scenario dạng FLAT/LEGACY + set/math modes.
// Bảo vệ đường wrap `_wrapFlat*` và các mode set/math khi chạy qua VM.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { VM } from '../src/core/vm/vm.js';

const WEB_METHODS = [
  'navigate', 'click', 'input', 'select', 'check', 'hover', 'scroll', 'upload',
  'screenshot', 'extract', 'waitFor', 'waitNav', 'waitNet', 'waitAny', 'dialog',
];

function mockWeb(over = {}) {
  const calls = [];
  const web = {};
  for (const m of WEB_METHODS) {
    web[m] = async (...args) => {
      calls.push([m, ...args]);
      return typeof over[m] === 'function' ? over[m](...args) : over[m];
    };
  }
  return { web, calls, find: (m) => calls.filter((c) => c[0] === m), last: (m) => [...calls].reverse().find((c) => c[0] === m) };
}

async function run(steps, over = {}) {
  const { web, calls, find, last } = mockWeb(over);
  const vm = new VM({
    adapters: { web },
    logger: { debug() {}, info() {}, warn() {}, error() {} },
    storage: {},
    onEvent() {},
  });
  vm.register({ id: 'main', inputs: {}, steps });
  const result = await vm.run('main', {});
  return { result, calls, find, last };
}

const retVar = (name, valueType = 'string') =>
  ({ type: 'return', mode: 'value', value: { valueType, value: '{{ ' + name + ' }}' } });

// ─────────────── FLAT WEB SHAPES ───────────────
describe('VM compat · flat click', () => {
  it('flat simple (selector/index/button)', async () => {
    const { last } = await run([{ type: 'click', selector: '#a', index: 2, button: 'right' }]);
    const c = last('click');
    assert.equal(c[1], '#a');
    assert.equal(c[2].index, 2);
    assert.equal(c[2].button, 'right');
  });
  it('flat conditional → waitFor pre-check rồi click', async () => {
    const { find } = await run([{ type: 'click', mode: 'conditional', selector: '#a' }]);
    assert.ok(find('waitFor').length >= 1);
    assert.equal(find('click').length, 1);
  });
  it('flat sequence (array) → click từng item', async () => {
    const { find } = await run([{ type: 'click', mode: 'sequence', sequence: [{ selector: '#a' }, { selector: '#b' }] }]);
    assert.deepEqual(find('click').map((c) => c[1]), ['#a', '#b']);
  });
});

describe('VM compat · flat select/check/hover/scroll/upload', () => {
  it('flat select value', async () => {
    const { last } = await run([{ type: 'select', selector: '#s', value: 'v1' }]);
    assert.equal(last('select')[1], '#s');
    assert.equal(last('select')[2], 'v1');
  });
  it('flat check value=false → action uncheck', async () => {
    const { last } = await run([{ type: 'check', selector: '#c', value: false }]);
    assert.equal(last('check')[1], '#c');
    assert.equal(last('check')[3].action, 'uncheck');
  });
  it('flat check value="toggle" → action toggle', async () => {
    const { last } = await run([{ type: 'check', selector: '#c', value: 'toggle' }]);
    assert.equal(last('check')[3].action, 'toggle');
  });
  it('flat hover', async () => {
    const { last } = await run([{ type: 'hover', selector: '#h' }]);
    assert.equal(last('hover')[1], '#h');
  });
  it('flat scroll (selector/to/smooth)', async () => {
    const { last } = await run([{ type: 'scroll', selector: '#e', to: 'top', smooth: true }]);
    const c = last('scroll');
    assert.equal(c[1], '#e');
    assert.equal(c[2].to, 'top');
    assert.equal(c[2].behavior, 'smooth');
  });
  it('flat upload (selector/path)', async () => {
    const { last } = await run([{ type: 'upload', selector: '#f', path: '/tmp/a.png' }]);
    assert.equal(last('upload')[1], '#f');
    assert.equal(last('upload')[2], '/tmp/a.png');
  });
});

describe('VM compat · flat screenshot/sleep', () => {
  it('flat screenshot fullPage → mode fullpage + gán as', async () => {
    const { last, result } = await run(
      [{ type: 'screenshot', as: 's', fullPage: true }, retVar('s')],
      { screenshot: () => 'DATA' }
    );
    assert.equal(last('screenshot')[1].mode, 'fullpage');
    assert.equal(result, 'DATA');
  });
  it('flat screenshot selector → mode element', async () => {
    const { last } = await run([{ type: 'screenshot', as: 's', selector: '#x' }], { screenshot: () => 'D' });
    assert.equal(last('screenshot')[1].mode, 'element');
    assert.equal(last('screenshot')[1].selector, '#x');
  });
  it('flat sleep (ms)', async () => {
    await run([{ type: 'sleep', ms: 1 }]);
  });
});

// ─────────────── SET MODES ───────────────
describe('VM compat · set modes', () => {
  it('flat set (không mode) — biểu thức', async () => {
    const { result } = await run([{ type: 'set', var: 'x', value: '{{ 2+3 }}' }, retVar('x', 'number')]);
    assert.equal(result, 5);
  });
  it('mode=value valueType=number', async () => {
    const { result } = await run([{ type: 'set', mode: 'value', var: 'x', valueType: 'number', value: '7' }, retVar('x', 'number')]);
    assert.equal(result, 7);
  });
  it('mode=expression', async () => {
    const { result } = await run([{ type: 'set', mode: 'expression', var: 'x', expr: '1+2' }, retVar('x', 'number')]);
    assert.equal(result, 3);
  });
  it('mode=from json_path (đọc biến khác)', async () => {
    const { result } = await run([
      { type: 'set', mode: 'value', var: 'y', valueType: 'number', value: 9 },
      { type: 'set', mode: 'from', var: 'z', source: { kind: 'json_path', expr: 'y' } },
      retVar('z', 'number'),
    ]);
    assert.equal(result, 9);
  });
  it('mode=from object_keys', async () => {
    const { result } = await run([
      { type: 'set', mode: 'value', var: 'o', valueType: 'json', value: '{"a":1,"b":2}' },
      { type: 'set', mode: 'from', var: 'k', source: { kind: 'object_keys', expr: 'o' } },
      { type: 'set', mode: 'expression', var: 'n', expr: 'k.length' },
      retVar('n', 'number'),
    ]);
    assert.equal(result, 2);
  });
  it('mode=from kind sai → ném lỗi', async () => {
    await assert.rejects(() => run([{ type: 'set', mode: 'from', var: 'z', source: { kind: 'nope', expr: 'x' } }]), /kind không hợp lệ/);
  });
  it('mode=multi gán nhiều biến', async () => {
    const { result } = await run([
      { type: 'set', mode: 'multi', assignments: [
        { var: 'a', valueType: 'number', value: 1 },
        { var: 'b', valueType: 'number', value: 2 },
      ] },
      { type: 'set', mode: 'expression', var: 's', expr: 'a+b' },
      retVar('s', 'number'),
    ]);
    assert.equal(result, 3);
  });
  it('mode=value thiếu var → ném lỗi', async () => {
    await assert.rejects(() => run([{ type: 'set', mode: 'value', valueType: 'number', value: 1 }]), /thiếu var/);
  });
});

// ─────────────── MATH MODES ───────────────
describe('VM compat · math modes', () => {
  it('flat math (không mode) cộng dồn', async () => {
    const { result } = await run([
      { type: 'set', mode: 'value', var: 'x', valueType: 'number', value: 10 },
      { type: 'math', var: 'x', op: '+', value: '{{ 5 }}' },
      retVar('x', 'number'),
    ]);
    assert.equal(result, 15);
  });
  it('mode=basic nhân', async () => {
    const { result } = await run([
      { type: 'set', mode: 'value', var: 'x', valueType: 'number', value: 4 },
      { type: 'math', mode: 'basic', var: 'x', op: '*', value: '{{ 3 }}' },
      retVar('x', 'number'),
    ]);
    assert.equal(result, 12);
  });
  it('mode=function max', async () => {
    const { result } = await run([{ type: 'math', mode: 'function', var: 'm', fn: 'max', args: ['{{ 1 }}', '{{ 9 }}', '{{ 3 }}'] }, retVar('m', 'number')]);
    assert.equal(result, 9);
  });
  it('mode=compare >', async () => {
    const { result } = await run([{ type: 'math', mode: 'compare', var: 'big', op: '>', left: '{{ 5 }}', right: '{{ 3 }}' }, retVar('big', 'boolean')]);
    assert.equal(result, true);
  });
  it('mode=expression', async () => {
    const { result } = await run([{ type: 'math', mode: 'expression', var: 'x', expr: '2*8' }, retVar('x', 'number')]);
    assert.equal(result, 16);
  });
  it('mode=basic output=new → biến mới', async () => {
    const { result } = await run([
      { type: 'set', mode: 'value', var: 'x', valueType: 'number', value: 5 },
      { type: 'math', mode: 'basic', var: 'x', op: '+', value: '{{ 1 }}', output: 'new' },
      retVar('x_new', 'number'),
    ]);
    assert.equal(result, 6);
  });
  it('mode=function fn sai → ném lỗi', async () => {
    await assert.rejects(() => run([{ type: 'math', mode: 'function', var: 'x', fn: 'nope', args: [] }]), /fn không hỗ trợ/);
  });
});
