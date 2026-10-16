// VM wrappers — flat → nested giữ dữ liệu (hồi quy v3.20.2).
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { VM } from '../src/core/vm/vm.js';

let vm;
before(() => {
  vm = new VM({ adapters: {}, logger: { info() {}, warn() {}, error() {} }, storage: {}, onEvent() {} });
});

describe('wrap giữ dữ liệu', () => {
  it('return', () => {
    const r = vm._wrapFlatReturn({ type: 'return', value: 1 });
    assert.equal(r.mode, 'value');
    assert.equal(r.value.value, 1);
    assert.ok(vm._isReturnNestedStep(r));
  });
  it('select', () => {
    const s = vm._wrapFlatSelect({ type: 'select', selector: '#s', value: 'v' });
    assert.equal(s.mode, 'value');
    assert.equal(s.value.value, 'v');
    assert.ok(vm._isSelectNestedStep(s));
  });
  it('screenshot', () => {
    const s = vm._wrapFlatScreenshot({ type: 'screenshot', fullpage: true, as: 'shot' });
    assert.equal(s.mode, 'fullpage');
    assert.equal(s.fullpage.as, 'shot');
    assert.ok(vm._isScreenshotNestedStep(s));
  });
  it('log', () => {
    const l = vm._wrapFlatLog({ type: 'log', level: 'warn', message: 'hi' });
    assert.equal(l.mode, 'message');
    assert.equal(l.message.message, 'hi');
    assert.ok(vm._isLogNestedStep(l));
  });
});
