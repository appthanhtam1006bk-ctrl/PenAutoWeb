// ============================================================
// schema — validation sâu (core/ir/schema.js)
// validateScenario(sc) → mảng lỗi; STEP_TYPES; makeScenario.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateScenario, makeScenario, listStepTypes, STEP_TYPES } from '../src/core/ir/schema.js';
import * as bd from '../src/ui/blockDefs.js';

const V = (steps) => validateScenario({ id: 't.t', name: 'T', steps });
const has = (errs, sub) => errs.some((e) => e.includes(sub));
const step = (type) => bd.compileBlock(bd.createBlock(type));

describe('schema — meta', () => {
  it('listStepTypes ≥ 33 + có type chính', () => {
    const t = listStepTypes();
    assert.ok(t.length >= 33);
    for (const n of ['navigate', 'click', 'if', 'forEach', 'try', 'retry', 'table']) assert.ok(t.includes(n), n);
    assert.equal(Object.keys(STEP_TYPES).length, t.length);
  });
  it('makeScenario: đủ field + mặc định', () => {
    const sc = makeScenario({ id: 'a.b', steps: [] });
    assert.equal(sc.$schema, 'penautoweb/1.0');
    assert.equal(sc.tool, 'PenAutoWeb');
    assert.equal(sc.id, 'a.b');
    assert.equal(sc.name, 'a.b');
    assert.equal(sc.version, '1.0.0');
    assert.deepEqual(sc.steps, []);
    assert.throws(() => makeScenario({ steps: [] }), /id bắt buộc/);
  });
  it('makeScenario: name/version/steps tùy biến', () => {
    const sc = makeScenario({ id: 'x', name: 'N', version: '2.0.0', inputs: { a: 1 }, steps: 'no' });
    assert.equal(sc.name, 'N');
    assert.equal(sc.version, '2.0.0');
    assert.deepEqual(sc.inputs, { a: 1 });
    assert.deepEqual(sc.steps, []); // non-array → []
  });
});

describe('schema — default hợp lệ cho nhiều type', () => {
  const VALID = ['input', 'waitNav', 'screenshot', 'set', 'math', 'table', 'while', 'break',
    'continue', 'return', 'throw', 'switch', 'if', 'try', 'retry', 'dialog', 'log', 'sleep'];
  for (const t of VALID) {
    it(`default ${t} hợp lệ`, () => assert.deepEqual(V([step(t)]), [], t));
  }
});

describe('schema — require theo type (default thiếu field → lỗi)', () => {
  const CASES = [
    ['navigate', 'url'],
    ['click', 'selector'],
    ['select', 'selector'],
    ['check', 'selector'],
    ['hover', 'selector'],
    ['scroll', 'selector'],
    ['upload', 'selector'],
    ['wait', 'selector'],
    ['waitFor', 'selector'],
    ['waitNet', 'urlPattern'],
    ['waitAny', 'selectors'],
    ['extract', 'extractBindings'],
    ['forEach', 'list'],
    ['call', 'scenario'],
  ];
  for (const [t, sub] of CASES) {
    it(`${t} thiếu ${sub} → lỗi`, () => assert.ok(has(V([step(t)]), sub), t));
  }
});

describe('schema — set', () => {
  it('value: valueType lạ', () => assert.ok(has(V([{ type: 'set', mode: 'value', var: 'a', valueType: 'nope', value: 1 }]), 'valueType')));
  it('value: thiếu var', () => assert.ok(has(V([{ type: 'set', mode: 'value', valueType: 'number', value: 1 }]), 'thiếu "var"')));
  it('value: thiếu value', () => assert.ok(has(V([{ type: 'set', mode: 'value', var: 'a', valueType: 'number' }]), 'thiếu "value"')));
  it('var không phải identifier', () => assert.ok(has(V([{ type: 'set', mode: 'value', var: '1bad', valueType: 'number', value: 1 }]), 'identifier')));
  it('mode lạ', () => assert.ok(has(V([{ type: 'set', mode: 'nope', var: 'a' }]), '"mode" không hợp lệ')));
  it('multi rỗng', () => assert.ok(has(V([{ type: 'set', mode: 'multi', assignments: [] }]), 'rỗng')));
  it('multi trùng var', () => assert.ok(has(V([{ type: 'set', mode: 'multi', assignments: [{ var: 'a', valueType: 'number', value: 1 }, { var: 'a', valueType: 'number', value: 2 }] }]), 'trùng')));
  it('expression thiếu expr', () => assert.ok(has(V([{ type: 'set', mode: 'expression', var: 'a', expr: '  ' }]), 'expr')));
  it('from thiếu source', () => assert.ok(has(V([{ type: 'set', mode: 'from', var: 'a' }]), 'thiếu "source"')));
  it('from kind lạ', () => assert.ok(has(V([{ type: 'set', mode: 'from', var: 'a', source: { kind: 'nope', expr: 'x' } }]), 'kind')));
  it('transforms không phải array', () => assert.ok(has(V([{ type: 'set', mode: 'value', var: 'a', valueType: 'string', value: 'x', transforms: 'no' }]), 'transforms')));
  it('value/null hợp lệ (không cần value)', () => assert.deepEqual(V([{ type: 'set', mode: 'value', var: 'a', valueType: 'null' }]), []));
});

describe('schema — math/control/exception', () => {
  it('math mode lạ', () => assert.ok(has(V([{ type: 'math', mode: 'nope', var: 'a' }]), 'math')));
  it('math basic thiếu var', () => assert.ok(has(V([{ type: 'math', mode: 'basic', op: '+', value: 1 }]), 'thiếu "var"')));
  it('call chain rỗng', () => assert.ok(has(V([{ type: 'call', mode: 'chain', chain: { steps: [] } }]), 'rỗng')));
  it('call parallel rỗng', () => assert.ok(has(V([{ type: 'call', mode: 'parallel', parallel: { calls: [] } }]), 'rỗng')));
  it('call simple thiếu scenario', () => assert.ok(has(V([{ type: 'call', mode: 'simple', simple: { inputs: {} } }]), 'scenario')));
  it('return object field thiếu value', () => assert.ok(has(V([{ type: 'return', mode: 'object', object: { fields: [{ key: 'k' }] } }]), 'value')));
  it('throw preset lạ', () => assert.ok(has(V([{ type: 'throw', mode: 'preset', preset: { preset: 'nope' } }]), 'preset')));
  it('try multiCatch rỗng', () => assert.ok(has(V([{ type: 'try', mode: 'multiCatch', multiCatch: { catchers: [] }, do: [] }]), 'catchers')));
  it('retry custom delays rỗng', () => assert.ok(has(V([{ type: 'retry', mode: 'custom', custom: { delays: [] }, do: [] }]), 'delays')));
  it('retry retryIf sai kiểu', () => assert.ok(has(V([{ type: 'retry', mode: 'fixed', fixed: { times: 1, delay: 0 }, retryIf: 5, do: [] }]), 'retryIf')));
  it('retry onRetry sai kiểu', () => assert.ok(has(V([{ type: 'retry', mode: 'fixed', fixed: { times: 1, delay: 0 }, onRetry: 'no', do: [] }]), 'onRetry')));
  it('retry legacy times âm', () => assert.ok(has(V([{ type: 'retry', times: -1, do: [] }]), 'times')));
});

describe('schema — các action cuối', () => {
  it('navigate relative thiếu path/url', () => assert.ok(has(V([{ type: 'navigate', mode: 'relative', relative: {} }]), 'url')));
  it('click sequence shape sai', () => assert.ok(has(V([{ type: 'click', mode: 'sequence', sequence: { items: [{}] } }]), 'sequence')));
  it('wait any thiếu selectors', () => assert.ok(has(V([{ type: 'wait', mode: 'any' }]), 'selectors')));
  it('select value thiếu selector', () => assert.ok(has(V([{ type: 'select', mode: 'value', value: {} }]), 'selector')));
  it('sleep ms sai', () => assert.ok(has(V([{ type: 'sleep', ms: 'x' }]), 'ms')));
  it('dialog mode lạ', () => assert.ok(has(V([{ type: 'dialog', mode: 'nope' }]), 'mode')));
  it('screenshot mode lạ → chấp nhận (lenient)', () => assert.deepEqual(V([{ type: 'screenshot', mode: 'nope' }]), []));
});

describe('schema — đệ quy container', () => {
  const bad = { type: 'nope' };
  it('do', () => assert.ok(has(V([{ type: 'forEach', mode: 'times', times: { count: 1, as: 'n' }, do: [bad] }]), 'do[0]')));
  it('then/else', () => assert.ok(has(V([{ type: 'if', cond: '{{x}}', then: [bad], else: [bad] }]), 'then[0]')));
  it('finally', () => assert.ok(has(V([{ type: 'try', mode: 'withFinally', withFinally: { catchAs: 'e' }, do: [], finally: [bad] }]), 'finally[0]')));
  it('catch.do', () => assert.ok(has(V([{ type: 'try', mode: 'simple', simple: { catchAs: 'e' }, do: [], catch: { do: [bad] } }]), 'catch.do[0]')));
  it('multiCatch.catchers.do', () => assert.ok(has(V([{ type: 'try', mode: 'multiCatch', multiCatch: { catchers: [{ matchCode: '*', as: 'e', do: [bad] }] }, do: [] }]), 'multiCatch.catchers[0].do[0]')));
  it('onRetry', () => assert.ok(has(V([{ type: 'retry', mode: 'fixed', fixed: { times: 1, delay: 0 }, onRetry: [bad], do: [] }]), 'onRetry[0]')));
  it('cases.do + default', () => {
    const e = V([{ type: 'switch', expr: 'x', cases: [{ match: 'a', do: [bad] }], default: [bad] }]);
    assert.ok(has(e, 'cases[0].do[0]'));
    assert.ok(has(e, 'default[0]'));
  });
  it('branches.do', () => assert.ok(has(V([{ type: 'if', branches: [{ cond: '{{x}}', do: [bad] }] }]), 'branches[0].do[0]')));
});

describe('schema — scenario lồng nhiều tầng lỗi đúng path', () => {
  it('lồng if → forEach → click thiếu selector', () => {
    const e = V([{ type: 'if', branches: [{ cond: '{{x}}', do: [
      { type: 'forEach', mode: 'times', times: { count: 2, as: 'n' }, do: [
        { type: 'click', mode: 'simple', simple: {} },
      ] },
    ] }] }]);
    assert.ok(has(e, 'branches[0].do[0].do[0]'));
    assert.ok(has(e, 'selector'));
  });
});

describe('schema — sub-validator từng action', () => {
  const E = (steps) => V(steps);
  it('input: text/sequence/mixed', () => {
    assert.ok(has(E([{ type: 'input', mode: 'text', text: {} }]), 'thiếu "value"'));
    assert.ok(has(E([{ type: 'input', mode: 'sequence', sequence: {} }]), '"sequence" phải là array'));
    assert.ok(has(E([{ type: 'input', mode: 'mixed', mixed: {} }]), '"text" phải là string'));
  });
  it('click: conditional preCondition + sequence', () => {
    const e = E([{ type: 'click', mode: 'conditional', conditional: { preCondition: { state: 'nope' }, simple: { selector: '#a' } } }]);
    assert.ok(has(e, 'preCondition'));
    assert.ok(has(E([{ type: 'click', mode: 'sequence', sequence: { items: [{}] } }]), '"sequence" phải là array'));
  });
  it('extract: rỗng + binding thiếu as/mode xấu', () => {
    assert.ok(has(E([{ type: 'extract', extractBindings: [] }]), 'extractBindings'));
    assert.ok(has(E([{ type: 'extract', extractBindings: [{ selector: '#a' }] }]), 'thiếu "as"'));
    assert.ok(has(E([{ type: 'extract', extractBindings: [{ as: 'x', mode: 'nope' }] }]), '"mode" không hợp lệ'));
  });
  it('wait: element/net/any', () => {
    assert.ok(has(E([{ type: 'wait', mode: 'element' }]), 'thiếu "selector"'));
    assert.ok(has(E([{ type: 'wait', mode: 'net' }]), 'thiếu "urlPattern"'));
    assert.ok(has(E([{ type: 'wait', mode: 'any', selectors: 'x' }]), '"selectors" phải là array'));
  });
  it('select: label/multi/optionIndex (legacy shape)', () => {
    assert.ok(has(E([{ type: 'select', mode: 'label', label: {} }]), '"selector" không hợp lệ'));
    assert.ok(has(E([{ type: 'select', mode: 'multi', multi: { selector: '#a' } }]), '"value"'));
    assert.ok(has(E([{ type: 'select', mode: 'optionIndex', optionIndex: { selector: '#a' } }]), '"selector" không hợp lệ'));
  });
  it('check/hover/scroll/upload', () => {
    assert.ok(has(E([{ type: 'check', mode: 'simple', simple: {} }]), '"selector" không hợp lệ'));
    assert.ok(has(E([{ type: 'check', mode: 'group', group: { items: [] } }]), '"selector" không hợp lệ'));
    assert.ok(has(E([{ type: 'hover', mode: 'sequence', sequence: { items: [] } }]), '"selector" không hợp lệ'));
    assert.ok(has(E([{ type: 'scroll', mode: 'element', element: {} }]), '"selector" không hợp lệ'));
    assert.ok(has(E([{ type: 'scroll', mode: 'page', page: { action: 'nope' } }]), '"action" không hợp lệ'));
    assert.ok(has(E([{ type: 'scroll', mode: 'infinite', infinite: { maxScrolls: -1 } }]), 'maxScrolls'));
    assert.ok(has(E([{ type: 'upload', mode: 'file', file: { selector: '#a' } }]), '"path" không hợp lệ'));
  });
  it('dialog custom nút thiếu id; navigate simple/history', () => {
    assert.ok(has(E([{ type: 'dialog', mode: 'custom', custom: { buttons: [{ label: 'OK' }] } }]), 'thiếu hoặc "id"'));
    assert.ok(has(E([{ type: 'navigate', mode: 'simple', simple: {} }]), '"url"'));
    assert.ok(has(E([{ type: 'navigate', mode: 'history', history: { action: 'nope' } }]), '"action" không hợp lệ'));
  });
});
