// designer.store — event-bus + render scheduler (P3).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { on, emit, scheduleRender, flushRender, hasPendingRender } from '../src/ui/designer.store.js';
import { sleep } from './helpers.mjs';

describe('event-bus', () => {
  it('on/emit + unregister', () => {
    let n = 0;
    const off = on('t-bus', () => n++);
    emit('t-bus');
    emit('t-bus');
    off();
    emit('t-bus');
    assert.equal(n, 2);
  });
  it('listener lỗi không lan sang listener khác', () => {
    let ok = false;
    on('t-err', () => { throw new Error('x'); });
    on('t-err', () => { ok = true; });
    emit('t-err');
    assert.equal(ok, true);
  });
});

describe('scheduleRender', () => {
  it('coalesce 3 lệnh nhanh thành 1', async () => {
    let n = 0;
    scheduleRender('t-coal', () => n++, 20);
    scheduleRender('t-coal', () => n++, 20);
    scheduleRender('t-coal', () => n++, 20);
    assert.equal(hasPendingRender('t-coal'), true);
    await sleep(60);
    assert.equal(n, 1);
    assert.equal(hasPendingRender('t-coal'), false);
  });
  it('flushRender chạy ngay + xóa pending', async () => {
    let n = 0;
    scheduleRender('t-flush', () => n++, 50);
    flushRender('t-flush');
    assert.equal(n, 1);
    await sleep(80);
    assert.equal(n, 1);
  });
});
