// blockDefs.compile — factory + compile/decompile + legacy shapes.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as bd from '../src/ui/blockDefs.js';
import {
  decompileStep, decompileScenario,
} from '../src/ui/designer.core.js';
import { state } from '../src/ui/designer.state.js';

const WB = { sheets: [{ name: 'S1', cells: {} }] };

describe('createBlock', () => {
  it('tạo được mọi BLOCK_DEFS key (≥27)', () => {
    const keys = Object.keys(bd.BLOCK_DEFS);
    assert.ok(keys.length >= 27, `chỉ có ${keys.length}`);
    for (const k of keys) {
      const b = bd.createBlock(k);
      assert.equal(b.type, k);
      assert.ok(b.params && typeof b.params === 'object');
      assert.ok(b.id);
    }
  });
  it('type lạ throw', () => {
    assert.throws(() => bd.createBlock('nope_xyz'), /không hỗ trợ/);
  });
});

describe('compileScenario thuần', () => {
  it('shape chuẩn penautoweb/1.0', () => {
    const sc = bd.compileScenario(
      { id: 'a.b', name: 'N', version: '1.0.0', inputs: {} },
      [{ id: 'b-1', type: 'click', params: { mode: 'simple', simple: { selector: '#a' } }, containers: {} }]
    );
    assert.equal(sc.$schema, 'penautoweb/1.0');
    assert.equal(sc.steps.length, 1);
    assert.equal(sc.steps[0].type, 'click');
  });
  it('clone sâu params (không alias)', () => {
    const params = { mode: 'simple', simple: { selector: '#a' } };
    const sc = bd.compileScenario({ id: 'x', name: 'X', inputs: {} },
      [{ id: 'b-1', type: 'click', params, containers: {} }]);
    sc.steps[0].simple.selector = '#changed';
    assert.equal(params.simple.selector, '#a');
  });
});

describe('decompile', () => {
  const NESTED = [
    { type: 'click', mode: 'simple', simple: { selector: '#a', index: 1 } },
    { type: 'input', mode: 'text', text: { selector: '#u', value: 'v' } },
    { type: 'navigate', mode: 'history', history: { action: 'back' } },
    { type: 'select', mode: 'multi', multi: { selector: '#s', values: ['a'] } },
    { type: 'set', mode: 'expression', expr: '{{a+b}}', var: 's' },
    { type: 'math', mode: 'compare', var: 'm', left: '{{a}}', op: '>', right: '{{b}}' },
    { type: 'table', as: 't', workbook: WB, readBindings: [{ as: 'r' }], writeBindings: [] },
    { type: 'if', mode: 'expression', condMode: 'expression', cond: '{{x}}', branches: [{ id: 'br-1', cond: '{{x}}', do: [] }], default: [] },
    { type: 'forEach', mode: 'times', times: { count: 3, as: 'n' }, do: [] },
    { type: 'while', mode: 'until', until: { cond: '{{d}}' }, do: [] },
    { type: 'break', mode: 'conditional', conditional: { cond: '{{x}}' } },
    { type: 'call', mode: 'parallel', parallel: { calls: [{ scenario: 'a' }], as: 'rs' } },
    { type: 'return', mode: 'value', value: { valueType: 'number', value: 1 } },
    { type: 'throw', mode: 'preset', preset: { preset: 'timeout', message: 't' } },
    { type: 'try', mode: 'multiCatch', multiCatch: { catchers: [{ id: 'c1', matchCode: 'E_*', as: 'e', do: [] }] }, do: [], finally: [], catch: { do: [] } },
    { type: 'retry', mode: 'until', until: { cond: '{{c}}', maxAttempts: 5 }, do: [], onRetry: [] },
    { type: 'dialog', mode: 'custom', surface: 'page', timeout: 5000, as: 'r', asAction: 'a', defaultValue: null, custom: { title: 'T', message: 'M', buttons: [{ id: 'ok', label: 'OK' }], input: { enabled: false } } },
    { type: 'log', mode: 'table', table: { level: 'info', label: 'L', data: [{ a: 1 }] } },
    { type: 'sleep', mode: 'until', until: { cond: '{{c}}', maxMs: 1000 } },
    { type: 'wait', mode: 'any', selectors: ['#a', { selector: '#b', label: 'B' }], as: 'm', timeout: 3000 },
    { type: 'extract', extractBindings: [{ selector: '#e', as: 'x' }] },
    { type: 'screenshot', mode: 'region', region: { x: 1, y: 2, w: 3, h: 4, as: 's' } },
  ];
  for (const s of NESTED) {
    it(`decompile + round-trip: ${s.type}`, () => {
      const b = decompileStep(JSON.parse(JSON.stringify(s)));
      assert.equal(b.type, s.type);
      assert.ok(b.params && b.id);
      const back = bd.compileBlock(b);
      assert.equal(back.type, s.type);
    });
  }

  const LEGACY = [
    [{ type: 'switch', expr: '{{v}}', cases: [{ match: 'a', do: [] }], default: [] }, 'if'],
    [{ type: 'waitFor', selector: '#x' }, 'wait'],
    [{ type: 'waitNav', waitUntil: 'load' }, 'wait'],
    [{ type: 'waitNet', urlPattern: '/api' }, 'wait'],
    [{ type: 'waitAny', selectors: ['#a'], as: 'm' }, 'wait'],
    [{ type: 'if', cond: '{{x}}', then: [], else: [] }, 'if'],
    [{ type: 'extract', selector: '#e', as: 'x', opt: { attr: 'href' } }, 'extract'],
    [{ type: 'set', var: 'v', value: 's' }, 'set'],
    [{ type: 'math', var: 'n', op: '+', value: 1 }, 'math'],
  ];
  for (const [s, expect] of LEGACY) {
    it(`legacy ${s.type} → ${expect}`, () => {
      assert.equal(decompileStep(JSON.parse(JSON.stringify(s))).type, expect);
    });
  }

  it('type lạ throw tiếng Việt', () => {
    assert.throws(() => decompileStep({ type: 'nope_xyz' }), /không hỗ trợ/);
  });

  it('decompileScenario (app) nạp vào state', () => {
    state.blocks = [];
    decompileScenario({ id: 'x', name: 'X', steps: [{ type: 'click', mode: 'simple', simple: { selector: '#a' } }] });
    assert.equal(state.meta.id, 'x');
    assert.equal(state.blocks.length, 1);
    assert.equal(state.blocks[0].type, 'click');
  });

  it('helpers export qua facade', () => {
    for (const n of ['setNested', 'getNested', 'makeId', 'migrateModifiersString', 'detectSetValueType'])
      assert.equal(typeof bd[n], 'function', n);
  });
});
