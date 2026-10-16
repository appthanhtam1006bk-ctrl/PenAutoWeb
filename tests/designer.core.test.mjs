// designer.core — compileList state-aware (skip disabled, delay→sleep,
// __blockId, isDoc-filter, đệ quy containers có lọc).
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../src/ui/designer.state.js';
import { compileList, compileScenario } from '../src/ui/designer.core.js';

function reset() {
  state.blocks = [];
  state.meta = { id: 't.t', name: 'T', version: '1.0.0', inputs: {} };
}
const B = (o) => ({
  id: 'b-x', type: 'click', params: { mode: 'simple', simple: { selector: '#a' } },
  enabled: true, note: '', delay: 0, containers: {}, ...o,
});

describe('compileList', () => {
  beforeEach(reset);

  it('bỏ block disabled', () => {
    state.blocks = [B({ id: 'b-1' }), B({ id: 'b-2', enabled: false })];
    const steps = compileList(state.blocks);
    assert.ok(!steps.some((s) => s.__blockId === 'b-2'));
    assert.ok(steps.some((s) => s.__blockId === 'b-1'));
  });
  it('delay>0 sinh step sleep', () => {
    state.blocks = [B({ id: 'b-3', delay: 50 })];
    const steps = compileList(state.blocks);
    assert.ok(steps.some((s) => s.type === 'sleep' && s.ms === 50));
  });
  it('gắn __blockId + note', () => {
    state.blocks = [B({ id: 'b-4', note: 'n4' })];
    const s = compileList(state.blocks).find((x) => x.__blockId === 'b-4');
    assert.equal(s.note, 'n4');
  });
  it('lọc sheet isDoc khỏi workbook', () => {
    state.blocks = [B({ id: 'b-5', type: 'table', params: { workbook: { sheets: [{ name: 'S1' }, { name: 'Doc', isDoc: true }] } } })];
    const s = compileList(state.blocks).find((x) => x.__blockId === 'b-5');
    assert.deepEqual(s.workbook.sheets.map((x) => x.name), ['S1']);
  });
  it('đệ quy containers có lọc disabled', () => {
    state.blocks = [{
      id: 'p-1', type: 'forEach', params: { mode: 'array', array: { expr: '{{items}}' } },
      enabled: true, note: '', delay: 0,
      containers: {
        do: [B({ id: 'c-1' }), B({ id: 'c-2', enabled: false })],
      },
    }];
    const steps = compileList(state.blocks);
    assert.equal(steps[0].do.length, 1);
    assert.equal(steps[0].do[0].__blockId, 'c-1');
  });
});

describe('compileScenario (state)', () => {
  beforeEach(reset);
  it('shape đầy đủ meta + steps', () => {
    state.blocks = [B({ id: 'b-1' })];
    state.meta = { id: 's.id', name: 'S', version: '2.0.0', description: 'd', author: 'a', tags: ['t'], inputs: { x: 1 } };
    const sc = compileScenario();
    assert.equal(sc.$schema, 'penautoweb/1.0');
    assert.equal(sc.id, 's.id');
    assert.equal(sc.description, 'd');
    assert.deepEqual(sc.tags, ['t']);
    assert.equal(sc.steps.length, 1);
  });
  it('clone sâu params (không alias)', () => {
    const params = { mode: 'simple', simple: { selector: '#a' } };
    state.blocks = [B({ id: 'b-1', params })];
    const sc = compileScenario();
    const step = sc.steps.find((x) => x.__blockId === 'b-1');
    step.simple.selector = '#changed';
    assert.equal(params.simple.selector, '#a');
  });
});
