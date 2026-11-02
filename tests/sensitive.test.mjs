// ============================================================
// PenAutoWeb — shared/sensitive (v3.99.0)
// Test: markSensitive (primitive wrapper + object proxy),
// redact deep, SensitiveValue toJSON, scope snapshot an toàn.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  markSensitive, isSensitive, redact, SensitiveValue, SENSITIVE_REDACTED
} from '../src/shared/sensitive.js';
import { Scope } from '../src/core/vm/scope.js';

describe('SensitiveValue (primitive)', () => {
  it('giữ giá trị thật cho so sánh / nối chuỗi', () => {
    const v = markSensitive('secret');
    assert.ok(v instanceof SensitiveValue);
    assert.equal(String(v), 'secret');
    assert.equal(v.valueOf(), 'secret');
    assert.equal(v + '!', 'secret!');
    assert.equal(v == 'secret', true);
    assert.equal(markSensitive(42) + 1, 43);
  });
  it('JSON.stringify → "***" (kể cả lồng trong object)', () => {
    assert.equal(JSON.stringify(markSensitive('secret')), '"***"');
    assert.equal(JSON.stringify({ pw: markSensitive('secret') }), '{"pw":"***"}');
  });
});

describe('markSensitive object (proxy)', () => {
  it('member access → giá trị con cũng nhạy cảm', () => {
    const v = markSensitive({ username: 'u', password: 'p' });
    assert.ok(isSensitive(v));
    const pw = v.password;
    assert.ok(isSensitive(pw));
    assert.equal(String(pw), 'p');
    assert.equal(v.username.valueOf(), 'u');
  });
  it('idempotent — cùng object trả cùng proxy', () => {
    const o = { a: 1 };
    assert.equal(markSensitive(o), markSensitive(o));
  });
  it('method vẫn gọi được, array con được đánh dấu', () => {
    const v = markSensitive({ list: [1, 2], greet() { return 'hi'; } });
    assert.equal(v.greet(), 'hi');
    assert.ok(isSensitive(v.list));
  });
  it('null/undefined/function giữ nguyên', () => {
    assert.equal(markSensitive(null), null);
    assert.equal(markSensitive(undefined), undefined);
    const f = () => 1;
    assert.equal(markSensitive(f), f);
  });
});

describe('redact', () => {
  it('giá trị thường giữ nguyên', () => {
    assert.equal(redact('ok'), 'ok');
    assert.equal(redact(7), 7);
    assert.equal(redact(null), null);
  });
  it('sensitive → "***"', () => {
    assert.equal(redact(markSensitive('x')), SENSITIVE_REDACTED);
    assert.equal(redact(markSensitive({ a: 1 })), SENSITIVE_REDACTED);
  });
  it('deep: chỉ redact đúng chỗ', () => {
    const out = redact({ user: 'u', pw: markSensitive('p'), arr: [1, markSensitive(2)], meta: { ok: true } });
    assert.deepEqual(out, { user: 'u', pw: '***', arr: [1, '***'], meta: { ok: true } });
  });
  it('function/symbol → undefined (không serialize)', () => {
    assert.equal(redact(() => 1), undefined);
  });
});

describe('scope snapshot — checkpoint/UI không leak secret', () => {
  it('partial + lazy redact; full giữ ref (backward-compat)', () => {
    const secret = markSensitive('hunter2');
    const s = new Scope(null, { pw: secret, ok: 1 });
    assert.equal(s.snapshot({ partial: true }).pw, SENSITIVE_REDACTED);
    assert.equal(s.snapshot({ partial: true }).ok, 1);
    assert.equal(s.snapshot({ partial: true, lazy: true }).pw, SENSITIVE_REDACTED);
    // full snapshot giữ ref gốc (không serialize) — hợp đồng cũ
    assert.equal(s.snapshot().pw, secret);
  });
  it('object chứa sensitive con → redact khi partial', () => {
    const s = new Scope(null, { cred: { user: 'u', pw: markSensitive('p') } });
    const snap = s.snapshot({ partial: true });
    assert.deepEqual(snap.cred, { user: 'u', pw: '***' });
  });
});
