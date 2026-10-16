// schema.validateScenario — shape + require + legacy + regression `if`.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateScenario } from '../src/core/ir/schema.js';

const V = (steps, extra = {}) => validateScenario({ id: 't.t', name: 'T', ...extra, steps });
const has = (errs, sub) => errs.some((e) => e.includes(sub));

describe('shape cơ bản', () => {
  it('scenario rỗng steps hợp lệ', () => assert.deepEqual(V([]), []));
  it('null → lỗi object', () => assert.ok(has(validateScenario(null), 'phải là object')));
  it('thiếu id', () => assert.ok(has(validateScenario({ steps: [] }), 'thiếu id')));
  it('steps không array', () => assert.ok(has(validateScenario({ id: 'a' }), 'phải là array')));
  it('step thiếu type', () => assert.ok(has(V([{}]), 'thiếu type')));
  it('type lạ', () => assert.ok(has(V([{ type: 'nope' }]), 'không hỗ trợ "nope"')));
});

describe('require theo type', () => {
  it('click thiếu selector (case Troubleshooting)', () => {
    assert.ok(has(V([{ type: 'click', mode: 'simple', simple: { selector: '', index: 1 } }]), 'selector'));
  });
  it('click đủ selector hợp lệ', () => {
    assert.deepEqual(V([{ type: 'click', mode: 'simple', simple: { selector: '#a', index: 1 } }]), []);
  });
  it('waitFor legacy thiếu selector', () => assert.ok(has(V([{ type: 'waitFor' }]), 'thiếu "selector"')));
  it('waitNet thiếu urlPattern', () => assert.ok(has(V([{ type: 'waitNet' }]), 'thiếu "urlPattern"')));
  it('table thiếu as', () => assert.ok(has(V([{ type: 'table' }]), 'thiếu "as"')));
  it('switch thiếu cases', () => assert.ok(has(V([{ type: 'switch', expr: '{{v}}' }]), 'thiếu "cases"')));
  it('parallel thiếu branches', () => assert.ok(has(V([{ type: 'parallel' }]), 'thiếu "branches"')));
});

describe('legacy + regression', () => {
  it('if có branches hợp lệ (regression v3.20.0)', () => {
    assert.deepEqual(V([{ type: 'if', mode: 'expression', condMode: 'expression', cond: '{{x}}', branches: [{ id: 'b', cond: '{{x}}', do: [] }], default: [] }]), []);
  });
  it('if legacy then/else hợp lệ', () => {
    assert.deepEqual(V([{ type: 'if', cond: '{{x}}', then: [], else: [] }]), []);
  });
  it('waitFor/waitAny/switch legacy hợp lệ', () => {
    assert.deepEqual(V([{ type: 'waitFor', selector: '#x' }]), []);
    assert.deepEqual(V([{ type: 'switch', expr: '{{v}}', cases: [{ match: 'a', do: [] }], default: [] }]), []);
  });
  it('sleep flat ms hợp lệ', () => {
    assert.deepEqual(V([{ type: 'sleep', ms: 500 }]), []);
  });
  it('đệ quy vào containers con', () => {
    const errs = V([{ type: 'if', mode: 'expression', condMode: 'expression', cond: '{{x}}', branches: [{ id: 'b', cond: '{{x}}', do: [{ type: 'nope' }] }], default: [] }]);
    assert.ok(has(errs, 'branches[0].do[0]'));
  });
});
