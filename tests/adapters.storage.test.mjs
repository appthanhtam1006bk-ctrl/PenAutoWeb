// ============================================================
// Adapters storage — test (ChromeStorage + MemoryStorage)
// ============================================================
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { ChromeStorage, MemoryStorage } from '../src/adapters/chrome/ChromeStorage.js';
import { sleep } from './helpers.mjs';

// ─── chrome.storage.local stub ───
let store;
before(() => {
  store = new Map();
  globalThis.chrome = {
    storage: {
      local: {
        async get(arg) {
          if (arg == null) return Object.fromEntries(store);
          if (Array.isArray(arg)) { const o = {}; for (const k of arg) if (store.has(k)) o[k] = store.get(k); return o; }
          const o = {}; if (store.has(arg)) o[arg] = store.get(arg); return o;
        },
        async set(obj) { for (const [k, v] of Object.entries(obj)) store.set(k, v); },
        async remove(arg) { for (const k of (Array.isArray(arg) ? arg : [arg])) store.delete(k); },
      },
    },
  };
});

describe('ChromeStorage', () => {
  it('get/getMany/list/listAll', async () => {
    store.clear(); store.set('a', 1); store.set('b', 2); store.set('c:x', 3);
    const s = new ChromeStorage();
    assert.equal(await s.get('a'), 1);
    assert.equal(await s.get('missing'), undefined);
    assert.equal(await s.get(null), undefined);
    assert.deepEqual(await s.getMany(['a', 'b']), { a: 1, b: 2 });
    assert.deepEqual(await s.getMany([]), {});
    assert.deepEqual((await s.list()).sort(), ['a', 'b', 'c:x']);
    assert.deepEqual(await s.list('c:'), ['c:x']);
    assert.deepEqual(await s.listAll('c:'), { 'c:x': 3 });
  });

  it('set / set(null) / setMany (mixed null) / remove', async () => {
    store.clear();
    const s = new ChromeStorage();
    await s.set('a', 10);
    assert.equal(store.get('a'), 10);
    await s.set('a', null);           // null → remove
    assert.equal(store.has('a'), false);
    await s.set(null, 1);             // no-op
    await s.setMany({ b: 2, c: 3, d: null });
    assert.equal(store.get('b'), 2);
    assert.equal(store.get('c'), 3);
    await s.remove('b');
    assert.equal(store.has('b'), false);
    await s.remove(['c', 'x']);
    assert.equal(store.has('c'), false);
    await s.remove([]);               // no-op
  });

  it('queueSet + flush (debounced batch)', async () => {
    store.clear();
    const s = new ChromeStorage({ batchMs: 5 });
    s.queueSet('k1', 1);
    s.queueSet('k2', 2);
    await s.flush();
    assert.equal(store.get('k1'), 1);
    assert.equal(store.get('k2'), 2);
    // queueSet sau đó rồi chờ debounce
    s.queueSet('k3', 3);
    await sleep(20);
    assert.equal(store.get('k3'), 3);
  });

  it('batchMs mặc định = LIMITS.STORAGE_BATCH_MS (200)', () => {
    const s = new ChromeStorage();
    assert.equal(s.batchMs, 200); // hồi quy: trước thiếu LIMITS.STORAGE_BATCH_MS → batchMs undefined
  });

  it('tx passthrough', async () => {
    store.clear();
    const s = new ChromeStorage();
    const r = await s.tx(async (self) => { await self.set('z', 9); return 'ok'; });
    assert.equal(r, 'ok');
    assert.equal(store.get('z'), 9);
  });
});

describe('MemoryStorage', () => {
  it('get/getMany/set/setMany/remove/list/listAll', async () => {
    const s = new MemoryStorage({ a: 1, b: 2, 'c:x': 3 });
    assert.equal(await s.get('a'), 1);
    assert.deepEqual(await s.getMany(['a', 'b', 'z']), { a: 1, b: 2 });
    assert.deepEqual(await s.getMany(null), {});
    await s.set('d', 4);
    await s.set('a', null); // delete
    assert.equal(await s.get('a'), undefined);
    await s.setMany({ e: 5, b: null });
    assert.equal(await s.get('e'), 5);
    assert.equal(await s.get('b'), undefined);
    await s.remove(['d', 'e']);
    assert.equal(await s.get('d'), undefined);
    assert.deepEqual((await s.list()).sort(), ['c:x']);
    assert.deepEqual(await s.listAll('c:'), { 'c:x': 3 });
  });
  it('queueSet = set; flush no-op; tx', async () => {
    const s = new MemoryStorage();
    await s.queueSet('q', 1);
    assert.equal(await s.get('q'), 1);
    await assert.doesNotReject(() => s.flush());
    assert.equal(await s.tx((self) => self.get('q')), 1);
  });
});
