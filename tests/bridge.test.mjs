// ============================================================
// Bridge UI ↔ SW — test (platform/chrome/bridge.js bindUIHandlers)
// ============================================================
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { bindUIHandlers } from '../src/platform/chrome/bridge.js';
import { MemoryStorage } from '../src/adapters/chrome/ChromeStorage.js';
import { MSG, k } from '../src/shared/constants.js';

let listener;
function fakeScheduler() {
  const calls = [];
  return {
    queue: [],
    _calls: calls,
    enqueue: (id, inputs, opts) => { calls.push(['enqueue', id, opts]); return 'flow-x'; },
    enqueueScenario: (sc) => { calls.push(['enqueueScenario', sc.id]); return 'flow-y'; },
    abort: () => calls.push(['abort']),
    clearQueue: () => { calls.push(['clearQueue']); return 3; },
    register: (sc) => calls.push(['register', sc.id]),
    unregister: (id) => calls.push(['unregister', id]),
    tick: () => calls.push(['tick']),
    getState: () => ({ running: null, queueLength: 0, isIdle: true }),
    listCheckpointFlowIds: async () => [{ flowId: 'f1', stepIndex: 2, ts: 5 }],
    getCheckpoint: async (id) => ({ stepIndex: 1, flowId: id }),
    clearCheckpoint: async (id) => calls.push(['clearCheckpoint', id]),
    flushCheckpoints: async () => calls.push(['flushCheckpoints']),
    getCheckpointPendingCount: () => 4,
  };
}

let sched; let storage; let logCalls; let hooksCalls; let logger;

before(async () => {
  globalThis.chrome = { runtime: { onMessage: { addListener: (fn) => { listener = fn; } } } };
  sched = fakeScheduler();
  storage = new MemoryStorage();
  await storage.set(k('scenario:a'), { id: 'a', name: 'Alpha', steps: [] });
  await storage.set(k('scenario:b'), { id: 'b', name: 'Beta', steps: [] });
  storage.flush = async () => { logCalls.push('flush'); };
  logCalls = [];
  hooksCalls = [];
  logger = {
    info() {}, debug() {}, warn() {}, error() {},
    dump: () => [{ m: 1 }],
    clear: () => logCalls.push('clearLog'),
  };
  bindUIHandlers(sched, logger, storage, {
    setActiveTab: async (id) => { hooksCalls.push(['setTab', id]); return true; },
    refreshActiveTab: async () => hooksCalls.push(['refreshTab']),
    scheduleKeepAlive: () => hooksCalls.push(['keepAlive']),
  });
});

function send(msg, timeoutMs = 500) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout chờ sendResponse: ' + msg.type)), timeoutMs);
    listener(msg, {}, (r) => { clearTimeout(t); resolve(r); });
  });
}

describe('bridge — run', () => {
  it('RUN_SCENARIO: enqueue + response + keepAlive + setTab', async () => {
    const r = await send({ type: MSG.RUN_SCENARIO, scenarioId: 'a', inputs: { x: 1 }, tabId: 7, flowId: 'F' });
    assert.equal(r.ok, true);
    assert.equal(r.flowId, 'flow-x');
    const call = sched._calls.find((c) => c[0] === 'enqueue');
    assert.equal(call[1], 'a');
    assert.equal(call[2].flowId, 'F');
    assert.ok(hooksCalls.some((h) => h[0] === 'setTab' && h[1] === 7));
    assert.ok(hooksCalls.some((h) => h[0] === 'keepAlive'));
  });
  it('RUN_SCENARIO không tabId → refreshActiveTab', async () => {
    hooksCalls.length = 0;
    await send({ type: MSG.RUN_SCENARIO, scenarioId: 'a' });
    assert.ok(hooksCalls.some((h) => h[0] === 'refreshTab'));
  });
  it('RUN_SCENARIO truyền resume options', async () => {
    sched._calls.length = 0;
    await send({ type: MSG.RUN_SCENARIO, scenarioId: 'a', resumeFromFlowId: 'old', resumeFromCheckpoint: { stepIndex: 1 } });
    const call = sched._calls.find((c) => c[0] === 'enqueue');
    assert.equal(call[2].resumeFromFlowId, 'old');
    assert.deepEqual(call[2].resumeFromCheckpoint, { stepIndex: 1 });
  });

  it('RUN_INLINE hợp lệ + thiếu steps', async () => {
    const ok = await send({ type: MSG.RUN_INLINE, scenario: { id: 'inl', steps: [] } });
    assert.equal(ok.ok, true);
    const bad = await send({ type: MSG.RUN_INLINE, scenario: {} });
    assert.equal(bad.ok, false);
    assert.match(bad.error, /steps/);
  });

  it('ABORT_SCENARIO', async () => {
    sched._calls.length = 0;
    const r = await send({ type: MSG.ABORT_SCENARIO });
    assert.equal(r.ok, true);
    assert.ok(sched._calls.some((c) => c[0] === 'abort'));
  });

  it('CLEAR_QUEUE + abortRunning', async () => {
    sched._calls.length = 0;
    const r = await send({ type: MSG.CLEAR_QUEUE, abortRunning: true });
    assert.equal(r.ok, true);
    assert.equal(r.removed, 3);
    assert.ok(sched._calls.some((c) => c[0] === 'abort'));
  });
});

describe('bridge — scenario CRUD', () => {
  it('LIST_SCENARIOS (sắp theo name)', async () => {
    const r = await send({ type: MSG.LIST_SCENARIOS });
    assert.equal(r.ok, true);
    assert.deepEqual(r.items.map((x) => x.id), ['a', 'b']);
  });
  it('SAVE_SCENARIO ok + thiếu id', async () => {
    const ok = await send({ type: MSG.SAVE_SCENARIO, scenario: { id: 'c', name: 'C', steps: [] } });
    assert.equal(ok.ok, true);
    assert.ok(sched._calls.some((c) => c[0] === 'register' && c[1] === 'c'));
    const bad = await send({ type: MSG.SAVE_SCENARIO, scenario: {} });
    assert.equal(bad.ok, false);
  });
  it('DELETE_SCENARIO ok + thiếu id', async () => {
    const ok = await send({ type: MSG.DELETE_SCENARIO, scenarioId: 'c' });
    assert.equal(ok.ok, true);
    assert.ok(sched._calls.some((c) => c[0] === 'unregister' && c[1] === 'c'));
    const bad = await send({ type: MSG.DELETE_SCENARIO });
    assert.equal(bad.ok, false);
  });
});

describe('bridge — log/state', () => {
  it('GET_LOG', async () => {
    const r = await send({ type: MSG.GET_LOG });
    assert.deepEqual(r.items, [{ m: 1 }]);
  });
  it('CLEAR_LOG', async () => {
    logCalls.length = 0;
    const r = await send({ type: MSG.CLEAR_LOG });
    assert.equal(r.ok, true);
    assert.ok(logCalls.includes('clearLog'));
  });
  it('GET_STATE', async () => {
    const r = await send({ type: MSG.GET_STATE });
    assert.equal(r.ok, true);
    assert.equal(r.isIdle, true);
  });
});

describe('bridge — checkpoint', () => {
  it('LIST_CHECKPOINTS', async () => {
    const r = await send({ type: MSG.LIST_CHECKPOINTS });
    assert.equal(r.items[0].flowId, 'f1');
  });
  it('GET_CHECKPOINT ok + thiếu flowId', async () => {
    const ok = await send({ type: MSG.GET_CHECKPOINT, flowId: 'f2' });
    assert.equal(ok.data.stepIndex, 1);
    const bad = await send({ type: MSG.GET_CHECKPOINT });
    assert.equal(bad.ok, false);
  });
  it('CLEAR_CHECKPOINT ok + thiếu flowId', async () => {
    sched._calls.length = 0;
    const ok = await send({ type: MSG.CLEAR_CHECKPOINT, flowId: 'f3' });
    assert.equal(ok.ok, true);
    assert.ok(sched._calls.some((c) => c[0] === 'clearCheckpoint' && c[1] === 'f3'));
    const bad = await send({ type: MSG.CLEAR_CHECKPOINT });
    assert.equal(bad.ok, false);
  });
  it('CHECKPOINT_FLUSH → pending', async () => {
    sched._calls.length = 0;
    const r = await send({ type: MSG.CHECKPOINT_FLUSH });
    assert.equal(r.ok, true);
    assert.equal(r.pending, 4);
    assert.ok(sched._calls.some((c) => c[0] === 'flushCheckpoints'));
  });
});

describe('bridge — misc', () => {
  it('STORAGE_FLUSH gọi storage.flush', async () => {
    logCalls.length = 0;
    const r = await send({ type: MSG.STORAGE_FLUSH });
    assert.equal(r.ok, true);
    assert.ok(logCalls.includes('flush'));
  });
  it('KEEP_ALIVE', async () => {
    const r = await send({ type: MSG.KEEP_ALIVE });
    assert.equal(r.alive, true);
    assert.ok(r.ts > 0);
  });
  it('message không thuộc CORE → listener bỏ qua (không response)', () => {
    const r = listener({ type: 'cs.ready' }, {}, () => { assert.fail('không nên response'); });
    assert.equal(r, undefined);
    assert.equal(listener(null, {}, () => {}), undefined);
  });
});
