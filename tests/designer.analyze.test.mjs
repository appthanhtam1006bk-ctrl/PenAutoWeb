// designer.analyze — analyzeVariables: mọi nhánh khai báo biến + orphan/shadow.
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../src/ui/designer.state.js';
import { analyzeVariables, inferVarType } from '../src/ui/designer.core.js';

const blk = (type, params = {}, containers) => {
  const b = { id: 'b-' + (blk._n = (blk._n || 0) + 1), type, params, enabled: true, note: '', delay: 0 };
  if (containers) b.containers = containers;
  return b;
};
function reset(blocks = [], inputs = {}) {
  state.blocks = blocks;
  state.meta = { id: 't.t', name: 'T', version: '1.0.0', inputs };
}

describe('analyzeVariables — khai báo theo loại block', () => {
  beforeEach(() => reset());

  it('set value (number/json/global)', () => {
    reset([
      blk('set', { mode: 'value', var: 'n', valueType: 'number', value: 1 }),
      blk('set', { mode: 'value', var: 'o', valueType: 'json', value: '{}' }),
      blk('set', { mode: 'value', var: 'g', valueType: 'string', scope: 'global' }),
    ]);
    const a = analyzeVariables();
    assert.equal(a.declared.get('n').type, 'number');
    assert.equal(a.declared.get('n').kind, 'assign');
    assert.equal(a.declared.get('o').type, 'object');
    assert.equal(a.declared.get('g').scope, 'global');
  });

  it('set multi → khai báo từng assignment', () => {
    reset([blk('set', { mode: 'multi', assignments: [{ var: 'a', valueType: 'number' }, { var: 'b', valueType: 'boolean' }] })]);
    const a = analyzeVariables();
    assert.equal(a.declared.get('a').type, 'number');
    assert.equal(a.declared.get('b').type, 'boolean');
  });

  it('math compare→boolean, basic→number', () => {
    reset([blk('math', { mode: 'compare', var: 'c' }), blk('math', { mode: 'basic', var: 'm' })]);
    const a = analyzeVariables();
    assert.equal(a.declared.get('c').type, 'boolean');
    assert.equal(a.declared.get('m').type, 'number');
  });

  it('extract as (multi→array)', () => {
    reset([blk('extract', { as: 'x', selector: '#e' }), blk('extract', { as: 'arr', multi: true })]);
    const a = analyzeVariables();
    assert.equal(a.declared.get('x').type, 'string');
    assert.equal(a.declared.get('arr').type, 'array');
  });

  it('table as + readBindings', () => {
    reset([blk('table', { as: 'wb', workbook: { sheets: [{ name: 'S' }] }, readBindings: [{ as: 'rows', mode: 'dataRows', name: 'R' }] })]);
    const a = analyzeVariables();
    assert.equal(a.declared.get('wb').type, 'workbook');
    assert.equal(a.declared.get('rows').type, 'array');
  });

  it('screenshot viewport/sequence', () => {
    reset([
      blk('screenshot', { mode: 'viewport', viewport: { as: 'shot' } }),
      blk('screenshot', { mode: 'sequence', sequence: { items: [{ as: 's1', selector: '#a' }] } }),
    ]);
    const a = analyzeVariables();
    assert.equal(a.declared.get('shot').type, 'string');
    assert.ok(a.declared.has('s1'));
  });

  it('dialog confirm→boolean, custom→object + asAction', () => {
    reset([
      blk('dialog', { mode: 'confirm', as: 'ok' }),
      blk('dialog', { mode: 'custom', as: 'res', asAction: 'act' }),
    ]);
    const a = analyzeVariables();
    assert.equal(a.declared.get('ok').type, 'boolean');
    assert.equal(a.declared.get('res').type, 'object');
    assert.ok(a.declared.has('act'));
  });

  it('forEach → as + $index (+ indexAs)', () => {
    reset([blk('forEach', { mode: 'array', array: { as: 'item', indexAs: 'idx' } })]);
    const a = analyzeVariables();
    assert.ok(a.declared.has('item') && a.declared.has('idx') && a.declared.has('$index'));
  });

  it('call output', () => {
    reset([blk('call', { mode: 'output', output: { as: 'out', scenario: 'x' } })]);
    assert.ok(analyzeVariables().declared.has('out'));
  });

  it('try retryCatch → catchAs', () => {
    reset([blk('try', { mode: 'retryCatch', retryCatch: { catchAs: 'err' } })]);
    const a = analyzeVariables();
    assert.equal(a.declared.get('err').kind, 'error');
  });

  it('wait/any → as + asLabel', () => {
    reset([blk('wait', { mode: 'any', as: 'sel', asLabel: 'lbl' })]);
    const a = analyzeVariables();
    assert.ok(a.declared.has('sel') && a.declared.has('lbl'));
  });

  it('meta.inputs → kind input', () => {
    reset([], { inp: 1 });
    assert.equal(analyzeVariables().declared.get('inp').kind, 'input');
  });
});

describe('analyzeVariables — refs / orphans / shadow', () => {
  beforeEach(() => reset());

  it('collectVarRefs: {{ x.y }} → usedSet x', () => {
    reset([blk('log', { mode: 'message', message: { level: 'info', message: '{{ x.y }}' } })]);
    const a = analyzeVariables();
    assert.ok(a.usedSet.has('x'));
  });

  it('biến dùng nhưng chưa khai → orphans', () => {
    reset([blk('log', { mode: 'message', message: { message: '{{ ghost }}' } })]);
    const a = analyzeVariables();
    assert.ok(a.orphans.some((o) => o.name === 'ghost'));
  });

  it('global + local cùng tên → shadowed phát hiện', () => {
    reset([
      blk('set', { mode: 'value', var: 'v', valueType: 'number', scope: 'global' }),
      blk('set', { mode: 'value', var: 'v', valueType: 'number', scope: 'local' }),
    ]);
    const a = analyzeVariables();
    assert.ok(a.declared.has('v'));
    const s = a.shadowed.find((x) => x.name === 'v');
    assert.ok(s, 'phải phát hiện shadow');
    assert.ok(s.globalBlock && s.localBlock);
  });
});

describe('inferVarType', () => {
  it('runtime ưu tiên; info; $index; any', () => {
    assert.equal(inferVarType('x', { type: 'string' }, { type: 'number' }), 'number');
    assert.equal(inferVarType('x', { type: 'string' }, null), 'string');
    assert.equal(inferVarType('$index', {}, null), 'number');
    assert.equal(inferVarType('x', null, null), 'any');
  });
});
