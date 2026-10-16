// errors — codes, retryable/fatal, signal, classify, wrap.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ErrCode, RpaError, BreakSignal, ContinueSignal, ReturnSignal,
  isSignal, isRpaError, isRetryable, isFatal, isAbortError, classify, wrap,
} from '../src/core/exception/errors.js';

describe('RpaError', () => {
  it('auto retryable/fatal theo code', () => {
    assert.equal(new RpaError(ErrCode.TIMEOUT, 't').meta.retryable, true);
    assert.equal(new RpaError(ErrCode.USER, 'u').meta.fatal, true);
    assert.equal(new RpaError(ErrCode.USER, 'u').meta.retryable, false);
  });
  it('meta explicit override', () => {
    assert.equal(new RpaError(ErrCode.USER, 'u', { retryable: true }).meta.retryable, true);
  });
});

describe('isRetryable / isFatal', () => {
  it('ma trận code', () => {
    assert.equal(isRetryable(new RpaError(ErrCode.NET, 'x')), true);
    assert.equal(isRetryable(new RpaError(ErrCode.RACE, 'x')), true);
    assert.equal(isRetryable(new RpaError(ErrCode.DATA, 'x')), false);
    assert.equal(isRetryable(new RpaError(ErrCode.ABORTED, 'x')), false);
    assert.equal(isFatal(new RpaError(ErrCode.RESOURCE, 'x')), true);
    assert.equal(isFatal(new RpaError(ErrCode.TIMEOUT, 'x')), false);
  });
  it('signal không retryable/fatal + unknown retryable', () => {
    const s = new BreakSignal();
    assert.equal(isSignal(s), true);
    assert.equal(isRetryable(s), false);
    assert.equal(isFatal(s), false);
    assert.equal(isRetryable(new Error('lạ')), true);
    assert.equal(isRetryable(null), false);
  });
});

describe('isSignal phân biệt signal/error', () => {
  it('3 signal + error thường', () => {
    assert.ok(isSignal(new BreakSignal()));
    assert.ok(isSignal(new ContinueSignal()));
    assert.ok(isSignal(new ReturnSignal('v')));
    assert.ok(!isSignal(new RpaError(ErrCode.USER, 'u')));
    assert.ok(!isSignal(new Error('x')));
  });
  it('isRpaError', () => {
    assert.ok(isRpaError(new RpaError(ErrCode.INTERNAL, 'i')));
    assert.ok(!isRpaError(new Error('x')));
  });
});

describe('classify', () => {
  const kinds = [
    [new RpaError(ErrCode.USER, 'u'), 'user'],
    [new RpaError(ErrCode.TIMEOUT, 't'), 'runtime'],
    [new RpaError(ErrCode.QUOTA, 'q'), 'resource'],
    [new RpaError(ErrCode.RACE, 'r'), 'conflict'],
    [new RpaError(ErrCode.INTERNAL, 'i'), 'internal'],
    [new BreakSignal(), 'signal'],
    [new RpaError(ErrCode.ABORTED, 'a'), 'aborted'],
    [new Error('x'), 'unknown'],
  ];
  for (const [e, kind] of kinds) {
    it(`kind ${kind}`, () => assert.equal(classify(e).kind, kind));
  }
});

describe('wrap + isAbortError', () => {
  it('RpaError/signal pass-through', () => {
    const r = new RpaError(ErrCode.DATA, 'd');
    assert.equal(wrap(r), r);
    const s = new ContinueSignal();
    assert.equal(wrap(s), s);
  });
  it('Error lạ → RpaError giữ cause', () => {
    const orig = new Error('gốc');
    const w = wrap(orig);
    assert.ok(w instanceof RpaError);
    assert.equal(w.code, ErrCode.INTERNAL);
    assert.equal(w.cause, orig);
  });
  it('abort detect', () => {
    assert.ok(isAbortError(new RpaError(ErrCode.ABORTED, 'a')));
    assert.ok(isAbortError(new Error('aborted by user')));
    assert.ok(!isAbortError(new Error('x')));
  });
});
