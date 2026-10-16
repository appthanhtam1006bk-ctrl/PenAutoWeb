// designer.log.format — fmtStepStart/fmtStepEnd cho 27 master.
// Characterization: khóa hành vi đã xác minh differential 78/78.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fmtStepStart, fmtStepEnd } from '../src/ui/designer.log.format.js';

describe('fmtStepStart', () => {
  const CASES = [
    [{ type: 'navigate', mode: 'simple', simple: { url: 'https://a.com' } }, '→ https://a.com'],
    [{ type: 'click', mode: 'simple', simple: { selector: '#b', index: 1 } }, '#b'],
    [{ type: 'input', mode: 'text', text: { selector: '#u', value: 'v' } }, '#u'],
    [{ type: 'wait', mode: 'element', selector: '#m', index: 1, state: 'visible' }, '#m'],
    [{ type: 'extract', extractBindings: [{}, {}, {}] }, '3 binding'],
    [{ type: 'set', mode: 'value', var: 'v', value: '1' }, 'v'],
    [{ type: 'forEach', mode: 'array', array: { expr: '{{items}}', as: 'item' } }, 'item'],
    [{ type: 'dialog', mode: 'confirm', confirm: {} }, 'confirm'],
    [{ type: 'sleep', mode: 'fixed', fixed: { ms: 500 } }, '500ms'],
    [{ type: 'try', mode: 'simple', simple: { catchAs: 'e' } }, 'e'],
    [{ type: 'retry', mode: 'fixed', fixed: { times: 3, delay: 1 } }, '3x'],
    [{ type: 'call', mode: 'simple', simple: { scenario: 'a.b' } }, 'a.b'],
    [{ type: 'return', mode: 'value', value: { valueType: 'string', value: 'z' } }, 'z'],
    [{ type: 'throw', mode: 'message', message: { error: 'E' } }, 'E'],
    [{ type: 'while', mode: 'condition', condition: { cond: '{{c}}' } }, '{{c}}'],
    [{ type: 'break', mode: 'simple', simple: {} }, 'break'],
    [{ type: 'log', mode: 'message', message: { level: 'info', message: 'hi' } }, 'hi'],
    [{ type: 'select', mode: 'value', value: { selector: '#s', value: 'v' } }, '#s'],
    [{ type: 'check', mode: 'simple', simple: { selector: '#c' } }, '#c'],
    [{ type: 'hover', mode: 'simple', simple: { selector: '#h' } }, '#h'],
    [{ type: 'upload', mode: 'file', file: { selector: '#f', path: 'a.csv' } }, 'a.csv'],
    [{ type: 'math', mode: 'basic', var: 'n', op: '+' }, 'n'],
    [{ type: 'continue', mode: 'simple', simple: {} }, 'continue'],
  ];
  for (const [step, expect] of CASES) {
    it(`start ${step.type}`, () => {
      const out = fmtStepStart(step);
      assert.equal(typeof out, 'string');
      assert.ok(out.includes(expect), JSON.stringify(out));
    });
  }
  it('null → chuỗi rỗng', () => {
    assert.equal(fmtStepStart(null), '');
  });
});

describe('fmtStepEnd', () => {
  it('set gán biến', () => {
    assert.ok(fmtStepEnd({ type: 'set', var: 'v' }, 42).includes('v'));
  });
  it('dialog confirm boolean', () => {
    assert.ok(fmtStepEnd({ type: 'dialog', mode: 'confirm', as: 'd' }, true).includes('true'));
  });
  it('return object', () => {
    assert.ok(fmtStepEnd({ type: 'return' }, { a: 1 }).includes('→'));
  });
  it('sleep fixed', () => {
    assert.ok(fmtStepEnd({ type: 'sleep', mode: 'fixed', fixed: { ms: 5 } }, 5).includes('5ms'));
  });
  it('luôn trả chuỗi', () => {
    for (const s of [{ type: 'click' }, { type: 'wait', mode: 'element', as: 'm' }, { type: 'screenshot', mode: 'viewport', viewport: { as: 's' } }])
      assert.equal(typeof fmtStepEnd(s, undefined), 'string');
  });
});
