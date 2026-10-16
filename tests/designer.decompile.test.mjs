// designer.core — DECOMPILE (đường APP dùng) + analyzeVariables.
// Bổ sung lỗ hổng §4c: golden cũ chỉ phủ bản decompile của blockDefs.compile,
// KHÔNG phủ bản designer.core (app). File này khoá shape của bản app.
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../src/ui/designer.state.js';
import {
  decompileStep, decompileScenario, analyzeVariables, inferVarType,
} from '../src/ui/designer.core.js';

function reset() {
  state.blocks = [];
  state.meta = { id: 't.t', name: 'T', version: '1.0.0', inputs: {} };
}

describe('decompileStep (designer.core — app)', () => {
  it('click nested → block có params + containers{}', () => {
    const b = decompileStep({ type: 'click', mode: 'simple', simple: { selector: '#a', index: 2 } });
    assert.equal(b.type, 'click');
    assert.equal(b.params.mode, 'simple');
    assert.equal(b.params.simple.selector, '#a');
    assert.ok(b.containers && typeof b.containers === 'object', 'phải có containers (shape app)');
    assert.equal(b.id.startsWith('b-'), true);
  });
  it('forEach nested → containers.do là array', () => {
    const b = decompileStep({ type: 'forEach', mode: 'array', array: { list: '{{ xs }}', as: 'x' }, do: [] });
    assert.equal(b.type, 'forEach');
    assert.equal(b.params.mode, 'array');
    assert.ok(Array.isArray(b.containers.do));
  });
  it('type không hỗ trợ → ném lỗi', () => {
    assert.throws(() => decompileStep({ type: 'nope_xyz' }), /không hỗ trợ/);
  });
});

describe('decompileScenario (designer.core — app)', () => {
  beforeEach(reset);
  it('nạp meta + blocks từ scenario', () => {
    decompileScenario({
      id: 's.id', name: 'S', version: '2.0.0',
      steps: [{ type: 'click', mode: 'simple', simple: { selector: '#a' } }],
    });
    assert.equal(state.meta.id, 's.id');
    assert.equal(state.meta.name, 'S');
    assert.equal(state.blocks.length, 1);
    assert.equal(state.blocks[0].type, 'click');
  });
});

describe('analyzeVariables', () => {
  beforeEach(reset);
  it('state rỗng → không ném', () => {
    const a = analyzeVariables();
    assert.ok(a.declared instanceof Map);
    assert.ok(a.usedSet instanceof Set);
  });
  it('forEach khai báo as + $index; log dùng biến → usedSet', () => {
    state.blocks = [
      { id: 'b-1', type: 'forEach', enabled: true, note: '', delay: 0,
        params: { mode: 'array', array: { as: 'x' } }, containers: {} },
      { id: 'b-2', type: 'log', enabled: true, note: '', delay: 0,
        params: { mode: 'message', message: { level: 'info', message: '{{ x }}' } }, containers: {} },
    ];
    const a = analyzeVariables();
    assert.ok(a.declared.has('x'), 'phải khai báo biến vòng lặp x');
    assert.ok(a.declared.has('$index'), 'phải có $index built-in');
    assert.ok(a.usedSet.has('x'), 'phải nhận diện x được dùng trong log');
  });
});

describe('inferVarType', () => {
  it('runtime type ưu tiên', () => assert.equal(inferVarType('x', { type: 'string' }, { type: 'number' }), 'number'));
  it('info type khi không có runtime', () => assert.equal(inferVarType('x', { type: 'string' }, null), 'string'));
  it('$index → number', () => assert.equal(inferVarType('$index', {}, null), 'number'));
  it('mặc định any', () => assert.equal(inferVarType('x', null, null), 'any'));
});
