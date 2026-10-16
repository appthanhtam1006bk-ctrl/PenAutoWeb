// ============================================================
// Scheduler — test (runtime/scheduler.js)
// Queue + run + flow events + checkpoint/resume + persist workbook.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Scheduler } from '../src/runtime/scheduler.js';
import { RpaError, ErrCode } from '../src/core/exception/errors.js';
import { memStorage, sleep } from './helpers.mjs';

const setE = (v, expr) => ({ type: 'set', mode: 'expression', var: v, expr });
const retVar = (name) => ({ type: 'return', mode: 'value', value: { valueType: 'number', value: '{{ ' + name + ' }}' } });

function mk(over = {}) {
  const events = [];
  const sched = new Scheduler({
    adapters: {},
    logger: { debug() {}, info() {}, warn() {}, error() {} },
    storage: memStorage(),
    onEvent: (e) => events.push(e),
    onWorkbookChange: over.onWorkbookChange || (async () => {}),
  });
  return { sched, events };
}
async function drain(sched, ms = 300) {
  const t0 = Date.now();
  while ((sched.hasPending() || sched.hasRunningFlow()) && Date.now() - t0 < ms) await sleep(2);
}
const evCount = (events, type) => events.filter((e) => e.type === type).length;

describe('scheduler — registry + queue', () => {
  it('register/list/get/has/unregister', () => {
    const { sched } = mk();
    sched.register({ id: 'a', steps: [] });
    assert.equal(sched.has('a'), true);
    assert.equal(sched.get('a').id, 'a');
    assert.equal(sched.list().length, 1);
    sched.unregister('a');
    assert.equal(sched.has('a'), false);
    sched.register(null); // no-op
    assert.equal(sched.list().length, 0);
  });

  it('enqueue → flowId + queue.add + state', () => {
    const { sched, events } = mk();
    sched.register({ id: 'a', steps: [] });
    const id = sched.enqueue('a');
    assert.match(id, /^flow-/);
    assert.equal(evCount(events, 'queue.add'), 1);
    assert.equal(sched.hasPending(), true);
    assert.equal(sched.isIdle(), false);
    const st = sched.getState();
    assert.equal(st.queueLength, 1);
    assert.equal(st.scenariosCount, 1);
    assert.equal(st.isIdle, false);
  });

  it('clearQueue', () => {
    const { sched } = mk();
    sched.register({ id: 'a', steps: [] });
    sched.enqueue('a'); sched.enqueue('a');
    assert.equal(sched.clearQueue(), 2);
    assert.equal(sched.hasPending(), false);
  });
});

describe('scheduler — run', () => {
  it('tick chạy flow thành công: flow.start + flow.end + result', async () => {
    const { sched, events } = mk();
    sched.register({ id: 'a', steps: [setE('x', '1 + 2'), retVar('x')] });
    sched.enqueue('a');
    await sched.tick();
    assert.equal(evCount(events, 'flow.start'), 1);
    assert.equal(evCount(events, 'flow.end'), 1);
    const end = events.find((e) => e.type === 'flow.end');
    assert.equal(end.result, 3);
    assert.equal(sched.isIdle(), true);
  });

  it('scenario không tồn tại → flow.error', async () => {
    const { sched, events } = mk();
    sched.enqueue('missing');
    await sched.tick();
    assert.equal(evCount(events, 'flow.error'), 1);
  });

  it('nhiều flow chạy tuần tự', async () => {
    const { sched, events } = mk();
    sched.register({ id: 'a', steps: [setE('x', '1')] });
    sched.enqueue('a'); sched.enqueue('a'); sched.enqueue('a');
    await sched.tick();
    await drain(sched);
    assert.equal(evCount(events, 'flow.end'), 3);
    assert.equal(sched.isIdle(), true);
  });

  it('lỗi flow → flow.error + globalHandler', async () => {
    const { sched, events } = mk();
    let handled = null;
    sched.setGlobalErrorHandler((err) => { handled = err; });
    sched.register({ id: 'a', steps: [{ type: 'throw', mode: 'message', message: { error: 'boom' } }] });
    sched.enqueue('a');
    await sched.tick();
    assert.equal(evCount(events, 'flow.error'), 1);
    assert.ok(handled);
    assert.match(handled.message, /boom/);
  });

  it('enqueueScenario inline: chạy + tự unregister', async () => {
    const { sched, events } = mk();
    const id = sched.enqueueScenario({ name: 'Inline', steps: [setE('y', '2 + 2')] });
    assert.match(id, /^flow-/);
    await sched.tick();
    assert.equal(evCount(events, 'flow.end'), 1);
    assert.equal(sched.getState().scenariosCount, 0); // temp đã cleanup
  });

  it('enqueueScenario thiếu steps → ném', () => {
    const { sched } = mk();
    assert.throws(() => sched.enqueueScenario({}), /steps bắt buộc/);
  });

  it('abort khi không chạy → không throw', () => {
    const { sched } = mk();
    assert.doesNotThrow(() => sched.abort());
    sched.register({ id: 'a', steps: [setE('x', '1')] });
    sched.enqueue('a');
    assert.doesNotThrow(() => sched.abort());
  });
});

describe('scheduler — checkpoint + resume', () => {
  it('flow lỗi giữ checkpoint; success thì clear', async () => {
    const { sched } = mk();
    sched.register({ id: 'fail', steps: [setE('x', '1'), { type: 'throw', mode: 'message', message: { error: 'x' } }] });
    const idFail = sched.enqueue('fail');
    await sched.tick();
    await sched.flushCheckpoints();
    assert.equal(await sched.hasCheckpoint(idFail), true);
    const ck = await sched.getCheckpoint(idFail);
    assert.equal(typeof ck.stepIndex, 'number');
    const list = await sched.listCheckpointFlowIds();
    assert.ok(list.some((x) => x.flowId === idFail));

    sched.register({ id: 'ok', steps: [setE('x', '1')] });
    const idOk = sched.enqueue('ok');
    await sched.tick();
    await sched.flushCheckpoints();
    assert.equal(await sched.hasCheckpoint(idOk), false);

    await sched.clearCheckpoint(idFail);
    assert.equal(await sched.hasCheckpoint(idFail), false);
  });

  it('resume inline (resumeFromCheckpoint) → bắt đầu từ step kế', async () => {
    const { sched, events } = mk();
    sched.register({ id: 'a', steps: [setE('seed', '1'), setE('target', 'seed'), retVar('target')] });
    sched.enqueue('a', {}, { resumeFromCheckpoint: { stepIndex: 0, scope: { seed: 99 } } });
    await sched.tick();
    const end = events.find((e) => e.type === 'flow.end');
    assert.equal(end.result, 99); // dùng seed=99 từ scope resume
  });

  it('resume từ storage (resumeFromFlowId)', async () => {
    const { sched, events } = mk();
    sched.register({ id: 'a', steps: [setE('seed', '1'), setE('target', 'seed'), retVar('target')] });
    // gieo checkpoint cho 1 flow
    await sched.checkpoint.save('flow-old', { stepIndex: 0, scope: { seed: 42 } });
    await sched.flushCheckpoints();
    sched.enqueue('a', {}, { resumeFromFlowId: 'flow-old' });
    await sched.tick();
    const end = events.find((e) => e.type === 'flow.end');
    assert.equal(end.result, 42);
  });

  it('enqueueResume: không checkpoint → chạy từ đầu', async () => {
    const { sched, events } = mk();
    sched.register({ id: 'a', steps: [setE('x', '7'), retVar('x')] });
    const id = await sched.enqueueResume('a');
    assert.match(id, /^flow-/);
    await sched.tick();
    assert.equal(events.find((e) => e.type === 'flow.end').result, 7);
  });

  it('enqueueResume: scenario lạ → ném', async () => {
    const { sched } = mk();
    await assert.rejects(() => sched.enqueueResume('missing'), /không tồn tại/);
  });
});

describe('scheduler — persist workbook', () => {
  it('table.workbook-changed → gọi onWorkbookChange', async () => {
    const calls = [];
    const { sched } = mk({ onWorkbookChange: async (p) => { calls.push(p); } });
    sched.onEvent({ type: 'table.workbook-changed', workbook: { sheets: [] }, blockId: 'b1', scenarioId: 'sc', flowId: 'f1' });
    await sleep(10);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].blockId, 'b1');
    assert.equal(calls[0].scenarioId, 'sc');
  });

  it('thiếu scenarioId → skip (không gọi)', async () => {
    let called = 0;
    const { sched } = mk({ onWorkbookChange: async () => { called++; } });
    sched.onEvent({ type: 'table.workbook-changed', workbook: { sheets: [] }, blockId: 'b1' });
    await sleep(10);
    assert.equal(called, 0);
  });

  it('onWorkbookChange lỗi E_QUOTA → emit persist.error', async () => {
    const { sched, events } = mk({ onWorkbookChange: async () => { throw new RpaError(ErrCode.QUOTA, 'đầy'); } });
    sched.onEvent({ type: 'table.workbook-changed', workbook: { sheets: [] }, blockId: 'b1', scenarioId: 'sc', flowId: 'f1' });
    await sleep(10);
    assert.equal(evCount(events, 'persist.error'), 1);
    assert.equal(events.find((e) => e.type === 'persist.error').code, ErrCode.QUOTA);
  });
});

describe('scheduler — dispose', () => {
  it('dispose không throw', async () => {
    const { sched } = mk();
    sched.register({ id: 'a', steps: [setE('x', '1')] });
    sched.enqueue('a');
    await sched.tick();
    await assert.doesNotReject(() => sched.dispose());
  });
});
