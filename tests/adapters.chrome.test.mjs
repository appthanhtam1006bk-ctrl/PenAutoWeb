// ============================================================
// Adapters Chrome — test (ChromeWeb · ChromeNet · WebRouter)
// ============================================================
import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ChromeWeb } from '../src/adapters/chrome/ChromeWeb.js';
import { ChromeNet } from '../src/adapters/chrome/ChromeNet.js';
import { WebRouter } from '../src/adapters/chrome/WebRouter.js';
import { ErrCode } from '../src/core/exception/errors.js';
import { MSG } from '../src/shared/constants.js';

// ─── chrome + fetch stub ───
let _lastError = null;
let responder = () => {};
let currentUrl = 'https://x.test/';
before(() => {
  globalThis.chrome = {
    runtime: {
      get lastError() { return _lastError; },
      sendMessage() {},
    },
    tabs: {
      sendMessage(tabId, msg, opts, cb) { responder(msg, cb); },
      update: async (id, o) => { if (o && o.url) currentUrl = o.url; },
      get: async () => ({ url: currentUrl, status: 'complete' }),
      goBack: async () => {},
      goForward: async () => {},
      reload: async () => {},
    },
    scripting: { executeScript: async () => {} },
  };
});
beforeEach(() => { _lastError = null; currentUrl = 'https://x.test/'; });

const logger = { warn() {}, debug() {}, info() {}, error() {} };
const mkWeb = () => new ChromeWeb({ tabId: 3, logger });

// responder: ping CS_PING → ok; action → onAction
const actionResponder = (onAction) => (msg, cb) => {
  if (msg.type === MSG.CS_PING) return cb({ ok: true });
  return onAction(msg, cb);
};

describe('ChromeWeb — _send + action', () => {
  it('click trả value từ content script', async () => {
    responder = actionResponder((msg, cb) => {
      assert.equal(msg.type, MSG.CS_ACTION);
      assert.equal(msg.cmd, 'click');
      cb({ ok: true, value: 'clicked' });
    });
    assert.equal(await mkWeb().click('#a', {}), 'clicked');
  });

  it('input/select/check/hover/scroll/upload/extract/screenshot/dialog trả value', async () => {
    responder = actionResponder((msg, cb) => cb({ ok: true, value: msg.cmd }));
    const w = mkWeb();
    assert.equal(await w.input('#a', 'x', {}), 'input');
    assert.equal(await w.select('#a', 'v', {}), 'select');
    assert.equal(await w.check('#a', 'v', {}), 'check');
    assert.equal(await w.hover('#a', {}), 'hover');
    assert.equal(await w.scroll('#a', {}), 'scroll');
    assert.equal(await w.upload('#a', ['p'], {}), 'upload');
    assert.equal(await w.extract('#a', {}), 'extract');
    assert.equal(await w.screenshot({}), 'screenshot');
    assert.equal(await w.dialog({}), 'dialog');
  });

  it('resp.ok=false → reject với code/message', async () => {
    responder = actionResponder((msg, cb) => cb({ ok: false, code: ErrCode.DATA, error: 'no data' }));
    await assert.rejects(() => mkWeb().click('#a', {}), (e) => e.code === ErrCode.DATA && /no data/.test(e.message));
  });

  it('lastError trên action → reject SELECTOR', async () => {
    responder = actionResponder((msg, cb) => { _lastError = { message: 'no receiver' }; cb({ ok: true, value: 1 }); });
    await assert.rejects(() => mkWeb().click('#a', {}), (e) => e.code === ErrCode.SELECTOR);
  });

  it('content không trả về → reject', async () => {
    responder = actionResponder((msg, cb) => cb(null));
    await assert.rejects(() => mkWeb().click('#a', {}), /không trả về/);
  });

  it('timeout → reject E_TIMEOUT', async () => {
    responder = actionResponder(() => { /* không cb */ });
    await assert.rejects(() => mkWeb().click('#a', { timeout: 5 }), (e) => e.code === ErrCode.TIMEOUT);
  });

  it('abort signal đã abort → reject E_ABORTED', async () => {
    const ctrl = new AbortController();
    ctrl.abort();
    responder = actionResponder((msg, cb) => cb({ ok: true, value: 1 }));
    await assert.rejects(() => mkWeb().click('#a', { signal: ctrl.signal }), (e) => e.code === ErrCode.ABORTED);
  });

  it('ensureLoaded: ping OK → không inject', async () => {
    let injected = false;
    globalThis.chrome.scripting.executeScript = async () => { injected = true; };
    responder = (msg, cb) => { assert.equal(msg.type, MSG.CS_PING); cb({ ok: true }); };
    await mkWeb().ensureLoaded();
    assert.equal(injected, false);
  });

  it('ensureLoaded: ping ✗ → inject rồi ping lại', async () => {
    let pingCount = 0; let injected = 0;
    globalThis.chrome.scripting.executeScript = async () => { injected++; };
    responder = (msg, cb) => { pingCount++; cb({ ok: pingCount >= 2 }); };
    await mkWeb().ensureLoaded();
    assert.equal(injected, 1);
    assert.ok(pingCount >= 2);
  });
});

describe('ChromeWeb — navigate + wait', () => {
  it('navigate simple: tabs.update + true', async () => {
    responder = actionResponder((msg, cb) => cb({ ok: true, value: 1 }));
    const w = mkWeb();
    assert.equal(await w.navigate('https://t/p', {}), true);
    assert.equal(currentUrl, 'https://t/p');
  });
  it('navigate simple thiếu url / mode lạ', async () => {
    const w = mkWeb();
    await assert.rejects(() => w.navigate('', {}), (e) => e.code === ErrCode.USER);
    await assert.rejects(() => w.navigate('x', { mode: 'nope' }), (e) => e.code === ErrCode.USER);
  });
  it('navigate relative resolve base từ tab URL', async () => {
    responder = actionResponder((msg, cb) => cb({ ok: true, value: 1 }));
    currentUrl = 'https://base.test/here';
    const r = await mkWeb().navigate('', { mode: 'relative', relative: { path: '/p' } });
    assert.equal(r.url, 'https://base.test/p');
  });
  it('navigate relative lỗi: thiếu path / path tuyệt đối', async () => {
    const w = mkWeb();
    await assert.rejects(() => w.navigate('', { mode: 'relative', relative: {} }), (e) => e.code === ErrCode.USER);
    await assert.rejects(() => w.navigate('', { mode: 'relative', relative: { path: 'http://x/y' } }), (e) => e.code === ErrCode.USER);
  });
  it('navigate history back/forward/reloadHard + action lạ', async () => {
    responder = actionResponder((msg, cb) => cb({ ok: true, value: 1 }));
    const w = mkWeb();
    assert.equal(await w.navigate('', { mode: 'history', history: { action: 'back' } }), true);
    assert.equal(await w.navigate('', { mode: 'history', history: { action: 'forward' } }), true);
    assert.equal(await w.navigate('', { mode: 'history', history: { action: 'reloadHard' } }), true);
    await assert.rejects(() => w.navigate('', { mode: 'history', history: { action: 'nope' } }), /action/);
  });
  it('navigate waitAfter kind=time', async () => {
    responder = actionResponder((msg, cb) => cb({ ok: true, value: 1 }));
    assert.equal(await mkWeb().navigate('https://t/', { waitAfter: { kind: 'time', time: 1 } }), true);
  });

  it('wait: thiếu mode → lỗi; các mode gửi _send', async () => {
    responder = actionResponder((msg, cb) => cb({ ok: true, value: msg.cmd }));
    const w = mkWeb();
    await assert.rejects(() => w.wait({}, {}), (e) => e.code === ErrCode.USER);
    assert.equal(await w.wait({ mode: 'element', selector: '#a' }, {}), 'wait');
    assert.equal(await w.waitFor('#a', {}), 'waitFor');
    assert.equal(await w.waitNav({}), 'waitNav');
    assert.equal(await w.waitNet('/api', {}), 'waitNet');
    assert.equal(await w.waitAny({ selectors: ['#a'] }, {}), 'waitAny');
  });

  it('extract + screenshot viewport; mode khác → lỗi', async () => {
    responder = actionResponder((msg, cb) => cb({ ok: true, value: msg.cmd }));
    assert.equal(await mkWeb().extract('#a', {}), 'extract');
    assert.equal(await mkWeb().screenshot({}), 'screenshot');
    await assert.rejects(() => mkWeb().screenshot({ mode: 'fullpage' }), (e) => e.code === ErrCode.USER);
  });
});

describe('ChromeNet', () => {
  const mkRes = (o = {}) => ({
    ok: o.ok !== false, status: o.status || 200, statusText: o.statusText || 'OK',
    url: o.url || 'https://x/', headers: { entries: () => [['content-type', 'application/json']] },
    text: async () => o.text || '{}',
  });

  it('request thành công (json + headers)', async () => {
    globalThis.fetch = async () => mkRes({ text: '{"a":1}' });
    const r = await new ChromeNet().request({ url: 'https://x/' });
    assert.equal(r.ok, true);
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, { a: 1 });
    assert.deepEqual(r.headers, [['content-type', 'application/json']]);
  });

  it('thiếu url → E_USER', async () => {
    await assert.rejects(() => new ChromeNet().request({}), (e) => e.code === ErrCode.USER);
  });

  it('AbortError → E_TIMEOUT', async () => {
    globalThis.fetch = async () => { const e = new Error('aborted'); e.name = 'AbortError'; throw e; };
    await assert.rejects(() => new ChromeNet().request({ url: 'https://x/' }), (e) => e.code === ErrCode.TIMEOUT);
  });

  it('lỗi mạng khác → E_NET', async () => {
    globalThis.fetch = async () => { throw new Error('boom'); };
    await assert.rejects(() => new ChromeNet().request({ url: 'https://x/' }), (e) => e.code === ErrCode.NET);
  });

  it('intercept → E_USER (chưa hỗ trợ)', async () => {
    await assert.rejects(() => new ChromeNet().intercept(), (e) => e.code === ErrCode.USER && /CDP/.test(e.message));
  });
});

describe('WebRouter', () => {
  const fake = (impl) => ({ click: impl, navigate: impl, upload: impl, input: impl, dispose: async () => {} });

  it('thiếu tabId → ném', () => {
    assert.throws(() => new WebRouter({}), /tabId/);
  });

  it('_pick: mặc định → DOM; trusted → CDP', () => {
    const r = new WebRouter({ tabId: 1, logger });
    const domFake = fake(async () => 'dom');
    const cdpFake = fake(async () => 'cdp');
    r.dom = domFake; r.cdp = cdpFake;
    assert.equal(r._pick(undefined), domFake);
    assert.equal(r._pick({}), domFake);
    assert.equal(r._pick({ trusted: true }), cdpFake);
    assert.equal(r._pick({ force: 'cdp' }), cdpFake);
    assert.equal(r.getStats().cdp, 2);
    assert.equal(r.getStats().dom, 2);
  });

  it('_pick: CDP disabled → fallback DOM', () => {
    const r = new WebRouter({ tabId: 1, logger });
    r.dom = fake(async () => 'dom'); r.cdp = null; r.cdpDisabled = true;
    assert.equal(r._pick({ trusted: true }), r.dom);
    assert.equal(r.getStats().cdpFallback, 1);
  });

  it('_pickCdpRequired: disabled → ném', () => {
    const r = new WebRouter({ tabId: 1, logger });
    r.cdpDisabled = true;
    assert.throws(() => r._pickCdpRequired('X'), /cần CDP/);
  });

  it('click routed tới adapter đã chọn', async () => {
    const r = new WebRouter({ tabId: 1, logger });
    r.dom = fake(async (s) => 'D:' + s);
    r.cdp = fake(async (s) => 'C:' + s);
    assert.equal(await r.click('#a'), 'D:#a');
    assert.equal(await r.click('#a', { trusted: true }), 'C:#a');
  });

  it('navigate: DOM mặc định; force=cdp → CDP', async () => {
    const r = new WebRouter({ tabId: 1, logger });
    r.dom = fake(async (u) => 'dom:' + u);
    r.cdp = fake(async (u) => 'cdp:' + u);
    assert.equal(await r.navigate('http://x'), 'dom:http://x');
    assert.equal(await r.navigate('http://x', { force: 'cdp' }), 'cdp:http://x');
  });

  it('upload luôn DOM (kể cả trusted)', async () => {
    const r = new WebRouter({ tabId: 1, logger });
    r.dom = fake(async () => 'dom');
    r.cdp = fake(async () => 'cdp');
    assert.equal(await r.upload('#f', [], { trusted: true }), 'dom');
  });

  it('auto-disable CDP sau N failure liên tiếp', async () => {
    const r = new WebRouter({ tabId: 1, logger, cdpFailThreshold: 2 });
    r.dom = fake(async () => 'dom');
    r.cdp = fake(async () => { throw new Error('cdp fail'); });
    await assert.rejects(() => r.click('#a', { trusted: true }));
    await assert.rejects(() => r.click('#a', { trusted: true }));
    assert.equal(r.getStats().cdpDisabled, true);
    assert.equal(r.getStats().cdpFail, 2);
  });

  it('dispose gọi cdp.dispose', async () => {
    const r = new WebRouter({ tabId: 1, logger });
    let disposed = false;
    r.cdp = { dispose: async () => { disposed = true; } };
    await r.dispose();
    assert.equal(disposed, true);
    assert.equal(r.cdp, null);
  });
});
