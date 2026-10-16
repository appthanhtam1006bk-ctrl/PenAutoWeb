// checkpoint — debounce save + flush + pending-first + migrate v1→v2.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Checkpoint } from '../src/core/exception/checkpoint.js';
import { memStorage, sleep } from './helpers.mjs';

const opts = () => ({ debounceMs: 10, batchSize: 100, lruSize: 10 });

describe('save/flush/load', () => {
  it('round-trip qua storage', async () => {
    const cp = new Checkpoint(memStorage(), opts());
    await cp.save('f1', { stepIndex: 3, scope: { a: 1 } });
    await cp.flush('f1');
    const got = await cp.load('f1');
    assert.equal(got.v, 2);
    assert.equal(got.stepIndex, 3);
    assert.deepEqual(got.scope, { a: 1 });
    assert.equal(got.flowId, 'f1');
  });
  it('pending-first: load thấy ngay chưa cần flush', async () => {
    const cp = new Checkpoint(memStorage(), opts());
    await cp.save('f2', { stepIndex: 7, scope: null });
    assert.equal(cp.getPendingCount(), 1);
    const got = await cp.load('f2');
    assert.equal(got.stepIndex, 7);
  });
  it('debounce tự flush', async () => {
    const st = memStorage();
    const cp = new Checkpoint(st, opts());
    await cp.save('f3', { stepIndex: 1, scope: null });
    await sleep(80);
    assert.equal(cp.getPendingCount(), 0);
    const got = await cp.load('f3');
    assert.equal(got.stepIndex, 1);
  });
  it('clear xóa pending + storage', async () => {
    const cp = new Checkpoint(memStorage(), opts());
    await cp.save('f4', { stepIndex: 1, scope: null });
    await cp.flush('f4');
    await cp.clear('f4');
    assert.equal(await cp.load('f4'), null);
  });
  it('load flow lạ → null', async () => {
    const cp = new Checkpoint(memStorage(), opts());
    assert.equal(await cp.load('nope'), null);
    assert.equal(await cp.load(''), null);
  });
});

describe('migrate v1 → v2 (idempotent)', () => {
  it('v1 thiếu v → đủ shape v2', () => {
    const cp = new Checkpoint(memStorage(), opts());
    const out = cp._migrate({ stepIndex: 5, scope: { x: 1 }, ts: 123 });
    assert.equal(out.v, 2);
    assert.equal(out.stepIndex, 5);
    assert.deepEqual(out.scope, { x: 1 });
    assert.equal(out.ts, 123);
  });
  it('v1 thiếu field → defaults', () => {
    const cp = new Checkpoint(memStorage(), opts());
    const out = cp._migrate({});
    assert.equal(out.v, 2);
    assert.equal(out.stepIndex, 0);
    assert.equal(out.scope, null);
  });
  it('v2 pass-through + null → null', () => {
    const cp = new Checkpoint(memStorage(), opts());
    const v2 = { v: 2, stepIndex: 1, scope: null, ts: 1, flowId: 'f' };
    assert.equal(cp._migrate(v2), v2);
    assert.equal(cp._migrate(null), null);
  });
});
