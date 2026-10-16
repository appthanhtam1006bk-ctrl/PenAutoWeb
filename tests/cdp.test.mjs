// ============================================================
// CDP wrapper — test (platform/cdp/CDP.js) với chrome.debugger stub
// ============================================================
import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CDP } from '../src/platform/cdp/CDP.js';

let attachCount, detachCount, failAttach, sendCalls;
before(() => {
  globalThis.chrome = {
    debugger: {
      attach: async () => { attachCount++; if (failAttach > 0) { failAttach--; throw new Error('attach fail'); } },
      detach: async () => { detachCount++; },
      sendCommand: async (_t, method, params) => { sendCalls.push([method, params]); return { method, params, ok: true }; },
      onDetach: { addListener() {}, removeListener() {} },
    },
  };
});
beforeEach(() => { attachCount = 0; detachCount = 0; failAttach = 0; sendCalls = []; });

const logger = { warn() {}, debug() {}, info() {}, error() {} };

describe('CDP wrapper', () => {
  it('send tự attach rồi sendCommand', async () => {
    const cdp = new CDP(1, logger);
    const r = await cdp.send('Runtime.evaluate', { expression: '1+1' });
    assert.equal(attachCount, 1);
    assert.equal(cdp.isAttached(), true);
    assert.deepEqual(r, { method: 'Runtime.evaluate', params: { expression: '1+1' }, ok: true });
    assert.equal(sendCalls.length, 1);
  });

  it('attach idempotent (không attach lại)', async () => {
    const cdp = new CDP(1, logger);
    await cdp.attach();
    await cdp.attach();
    await cdp.send('Page.enable', {});
    assert.equal(attachCount, 1);
    assert.equal(cdp.attachSeq(), 1);
  });

  it('detach: gọi chrome.debugger.detach + attached=false', async () => {
    const cdp = new CDP(1, logger);
    await cdp.send('Page.enable', {});
    await cdp.detach();
    assert.equal(detachCount, 1);
    assert.equal(cdp.isAttached(), false);
  });

  it('detach khi chưa attach → chỉ cleanup, không gọi detach', async () => {
    const cdp = new CDP(1, logger);
    await cdp.detach();
    assert.equal(detachCount, 0);
  });

  it('attach retry: fail lần đầu rồi thành công', async () => {
    failAttach = 1; // lần 1 fail, lần 2 ok
    const cdp = new CDP(1, logger);
    await cdp.attach();
    assert.equal(attachCount, 2);
    assert.equal(cdp.isAttached(), true);
  });

  it('attach fail hết lượt → ném', async () => {
    failAttach = 99;
    const cdp = new CDP(1, logger);
    await assert.rejects(() => cdp.attach(), /CDP attach thất bại/);
  });
});
