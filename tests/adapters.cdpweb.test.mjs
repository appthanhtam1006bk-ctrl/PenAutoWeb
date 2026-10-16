// ============================================================
// CDPWeb — test (adapters/chrome/CDPWeb.js) với fake cdp.send
// Không cần chrome.debugger thật: inject `web.cdp = { send, detach }`.
// ============================================================
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { CDPWeb } from '../src/adapters/chrome/CDPWeb.js';
import { ErrCode } from '../src/core/exception/errors.js';

before(() => {
  globalThis.chrome = { runtime: { sendMessage: (msg, cb) => cb && cb({ ok: true }) } };
});

const logger = { warn() {}, debug() {}, info() {}, error() {} };

function mkWeb(evalFn) {
  const calls = [];
  const web = new CDPWeb({ tabId: 1, logger });
  web.cdp = {
    calls,
    async send(method, params = {}) {
      calls.push([method, params]);
      if (method === 'Runtime.evaluate') {
        return { result: { value: evalFn ? evalFn(params.expression, params) : null } };
      }
      if (method === 'Page.captureScreenshot') return { data: 'SHOTDATA' };
      return {};
    },
    async detach() { calls.push(['detach']); },
  };
  return { web, calls };
}
const boxEval = (expr) => {
  const e = String(expr);
  if (e.includes('readyState')) return 'complete';
  if (e.includes('location.origin')) return 'https://base.test';
  if (e.includes('getBoundingClientRect')) return { x: 10, y: 20, w: 4, h: 4, width: 4, height: 4 };
  return null;
};
const countOf = (calls, method) => calls.filter((c) => c[0] === method).length;
const findCall = (calls, method) => calls.find((c) => c[0] === method);

describe('CDPWeb — low-level helpers', () => {
  it('_elBox trả box', async () => {
    const { web } = mkWeb(boxEval);
    const box = await web._elBox('#a', 1, {});
    assert.equal(box.x, 10);
    assert.equal(box.y, 20);
  });
  it('_elBox không tìm thấy → SELECTOR', async () => {
    const { web } = mkWeb(() => null);
    await assert.rejects(() => web._elBox('#a', 1, {}), (e) => e.code === ErrCode.SELECTOR);
  });
  it('_elBoxWithFallback trả box; null → lỗi', async () => {
    const ok = mkWeb(boxEval);
    const v = await ok.web._elBoxWithFallback('#a', 1, ['#b'], {});
    assert.equal(v.x, 10);
    const bad = mkWeb(() => null);
    await assert.rejects(() => bad.web._elBoxWithFallback('#a', 1, [], {}), /không tìm thấy element/);
  });
  it('_focus gửi Runtime.evaluate', async () => {
    const { web, calls } = mkWeb(boxEval);
    await web._focus('#a', 1);
    assert.ok(countOf(calls, 'Runtime.evaluate') >= 1);
  });
  it('_evaluate trả value; exceptionDetails → INTERNAL', async () => {
    const { web } = mkWeb(() => 'VAL');
    assert.equal(await web._evaluate('x'), 'VAL');
    const w2 = new CDPWeb({ tabId: 1, logger });
    w2.cdp = { send: async () => ({ exceptionDetails: { text: 'boom' } }) };
    await assert.rejects(() => w2._evaluate('x'), (e) => e.code === ErrCode.INTERNAL);
  });
});

describe('CDPWeb — navigate', () => {
  it('simple: Page.navigate + true', async () => {
    const { web, calls } = mkWeb(boxEval);
    assert.equal(await web.navigate('https://t/', {}), true);
    assert.equal(findCall(calls, 'Page.navigate')[1].url, 'https://t/');
  });
  it('simple thiếu url / mode lạ → lỗi', async () => {
    const { web } = mkWeb(boxEval);
    await assert.rejects(() => web.navigate('', {}), (e) => e.code === ErrCode.USER);
    await assert.rejects(() => web.navigate('x', { mode: 'nope' }), (e) => e.code === ErrCode.USER);
  });
  it('relative: resolve từ location.origin', async () => {
    const { web, calls } = mkWeb(boxEval);
    const r = await web.navigate('', { mode: 'relative', relative: { path: '/p' } });
    assert.equal(r.url, 'https://base.test/p');
    assert.equal(findCall(calls, 'Page.navigate')[1].url, 'https://base.test/p');
  });
  it('relative thiếu path → lỗi', async () => {
    const { web } = mkWeb(boxEval);
    await assert.rejects(() => web.navigate('', { mode: 'relative', relative: {} }), (e) => e.code === ErrCode.USER);
  });
  it('history: reload gọi Page.reload', async () => {
    const { web, calls } = mkWeb(boxEval);
    assert.equal(await web.navigate('', { mode: 'history', history: { action: 'reload' } }), true);
    assert.equal(countOf(calls, 'Page.reload'), 1);
  });
  it('history: action lạ → lỗi', async () => {
    const { web } = mkWeb(boxEval);
    await assert.rejects(() => web.navigate('', { mode: 'history', history: { action: 'nope' } }), (e) => e.code === ErrCode.USER);
  });
});

describe('CDPWeb — click', () => {
  it('click gửi chuỗi mouse events', async () => {
    const { web, calls } = mkWeb(boxEval);
    assert.equal(await web.click('#a', {}), true);
    assert.equal(countOf(calls, 'Input.dispatchMouseEvent'), 3); // moved + pressed + released
    assert.equal(findCall(calls, 'Input.dispatchMouseEvent')[1].type, 'mouseMoved');
  });
  it('clickCount=2 → 2 cặp pressed/released', async () => {
    const { web, calls } = mkWeb(boxEval);
    await web.click('#a', { clickCount: 2 });
    const pressed = calls.filter((c) => c[0] === 'Input.dispatchMouseEvent' && c[1].type === 'mousePressed');
    assert.equal(pressed.length, 2);
    assert.equal(pressed[1][1].clickCount, 2);
  });
  it('button=right', async () => {
    const { web, calls } = mkWeb(boxEval);
    await web.click('#a', { button: 'right' });
    const pressed = calls.find((c) => c[1] && c[1].type === 'mousePressed');
    assert.equal(pressed[1].button, 'right');
  });
  it('không tìm thấy → reject', async () => {
    const { web } = mkWeb(() => null);
    await assert.rejects(() => web.click('#a', {}));
  });
});

describe('CDPWeb — input', () => {
  it('text: clear (ctrl+a, Delete) + insertText', async () => {
    const { web, calls } = mkWeb(boxEval);
    assert.equal(await web.input('#a', 'hi', {}), true);
    assert.equal(countOf(calls, 'Input.dispatchKeyEvent'), 4); // a-down/up, Delete-down/up
    const ins = findCall(calls, 'Input.insertText');
    assert.equal(ins[1].text, 'hi');
  });
  it('sequence: chỉ dispatchKeyEvent', async () => {
    const { web, calls } = mkWeb(boxEval);
    await web.input('#a', '', { mode: 'sequence', sequence: [{ key: 'Enter' }] });
    assert.ok(countOf(calls, 'Input.dispatchKeyEvent') >= 2);
  });
  it('pressEnter', async () => {
    const { web, calls } = mkWeb(boxEval);
    await web.input('#a', 'x', { pressEnter: true });
    assert.ok(countOf(calls, 'Input.dispatchKeyEvent') >= 6);
  });
});

describe('CDPWeb — screenshot', () => {
  it('viewport → data URL', async () => {
    const { web, calls } = mkWeb(boxEval);
    const url = await web.screenshot({});
    assert.match(url, /^data:image\/png;base64,SHOTDATA$/);
    assert.equal(findCall(calls, 'Page.captureScreenshot')[1].format, 'png');
  });
  it('viewport jpeg + quality', async () => {
    const { web, calls } = mkWeb(boxEval);
    const url = await web.screenshot({ format: 'jpeg', quality: 50 });
    assert.match(url, /^data:image\/jpeg;base64,/);
    assert.equal(findCall(calls, 'Page.captureScreenshot')[1].quality, 50);
  });
  it('element thiếu selector → lỗi; element hợp lệ → data URL', async () => {
    const bad = mkWeb(boxEval);
    await assert.rejects(() => bad.web.screenshot({ mode: 'element' }), (e) => e.code === ErrCode.USER);
    const ok = mkWeb(boxEval);
    const url = await ok.web.screenshot({ mode: 'element', selector: '#a' });
    assert.match(url, /^data:image\/png;base64,/);
  });
  it('region + fullpage + sequence', async () => {
    const { web } = mkWeb(boxEval);
    assert.match(await web.screenshot({ mode: 'region', x: 1, y: 2, w: 3, h: 4 }), /base64/);
    assert.match(await web.screenshot({ mode: 'fullpage' }), /base64/);
    const seq = await web.screenshot({ mode: 'sequence', items: [{ selector: '#a', as: 's1' }] });
    assert.equal(seq[0].as, 's1');
    assert.ok(seq[0].dataUrl);
  });
  it('sequence rỗng / mode lạ → lỗi', async () => {
    const { web } = mkWeb(boxEval);
    await assert.rejects(() => web.screenshot({ mode: 'sequence', items: [] }), (e) => e.code === ErrCode.USER);
    await assert.rejects(() => web.screenshot({ mode: 'nope' }), (e) => e.code === ErrCode.USER);
  });
});

describe('CDPWeb — extract / wait / upload / dispose', () => {
  it('extract text trả value; meta; table/form null → lỗi; list null → []', async () => {
    assert.equal(await mkWeb(() => 'HI').web.extract('#a', { mode: 'text' }), 'HI');
    assert.deepEqual(await mkWeb(() => ({ title: 't' })).web.extract(null, { mode: 'meta' }), { title: 't' });
    await assert.rejects(() => mkWeb(() => null).web.extract('#a', { mode: 'table' }), (e) => e.code === ErrCode.SELECTOR);
    await assert.rejects(() => mkWeb(() => null).web.extract('#a', { mode: 'form' }), (e) => e.code === ErrCode.SELECTOR);
    assert.deepEqual(await mkWeb(() => null).web.extract('#a', { mode: 'list' }), []);
  });

  it('waitFor true; timeout → lỗi', async () => {
    assert.equal(await mkWeb(() => true).web.waitFor('#a', {}), true);
    await assert.rejects(() => mkWeb(() => false).web.waitFor('#a', { timeout: 30 }), (e) => e.code === ErrCode.TIMEOUT);
  });

  it('wait dispatch: element/net/invalid', async () => {
    assert.equal(await mkWeb(() => true).web.wait({ mode: 'element', selector: '#a' }, {}), true);
    await assert.rejects(() => mkWeb(() => true).web.wait({ mode: 'net' }, {}), (e) => e.code === ErrCode.USER);
    await assert.rejects(() => mkWeb(() => true).web.wait({ mode: 'nope' }, {}), (e) => e.code === ErrCode.USER);
  });

  it('waitAny: rỗng → null; match → selector', async () => {
    assert.deepEqual(await mkWeb(() => null).web.waitAny({ selectors: [] }, {}), { selector: null, label: null });
    const r = await mkWeb(() => ({ selector: '#a', label: 'A' })).web.waitAny({ selectors: ['#a'] }, {});
    assert.deepEqual(r, { selector: '#a', label: 'A' });
  });

  it('waitNav: readyState complete → true', async () => {
    assert.equal(await mkWeb(boxEval).web.waitNav({}), true);
  });

  it('waitNet qua chrome.runtime.sendMessage', async () => {
    assert.equal(await mkWeb(() => true).web.waitNet('/api', {}), true);
  });

  it('upload → lỗi chưa hỗ trợ', async () => {
    await assert.rejects(() => mkWeb(boxEval).web.upload(), (e) => e.code === ErrCode.USER && /chưa hỗ trợ/.test(e.message));
  });

  it('dispose gọi cdp.detach', async () => {
    const { web, calls } = mkWeb(boxEval);
    await web.dispose();
    assert.ok(calls.some((c) => c[0] === 'detach'));
  });
});

describe('CDPWeb — select / check / hover / scroll / preCondition', () => {
  const constEval = (r) => () => r;
  const stateEval = (over) => (expr) => {
    const e = String(expr);
    if (over.checked !== undefined && e.includes('el.checked')) return over.checked;
    if (over.disabled !== undefined && e.includes('disabled')) return over.disabled;
    if (over.text !== undefined && (e.includes('textContent') || e.includes('innerText'))) return over.text;
    if (e.includes('getBoundingClientRect')) return { x: 1, y: 2, w: 1, h: 1 };
    if (e.includes('readyState')) return 'complete';
    return over.def !== undefined ? over.def : null;
  };

  it('select value/label/optionIndex/multi → true', async () => {
    assert.equal(await mkWeb(constEval({ ok: true, value: 'x' })).web.select('#s', 'x', {}), true);
    assert.equal(await mkWeb(constEval({ ok: true, value: 'x' })).web.select('#s', '', { mode: 'label', label: 'A' }), true);
    assert.equal(await mkWeb(constEval({ ok: true, value: 'x' })).web.select('#s', '', { mode: 'optionIndex', optionIndex: 1 }), true);
    assert.equal(await mkWeb(constEval({ ok: true, count: 1 })).web.select('#s', '', { mode: 'multi', values: ['a'] }), true);
  });
  it('select lỗi', async () => {
    await assert.rejects(() => mkWeb(constEval({ ok: false, reason: 'not_found' })).web.select('#s', 'x', {}), (e) => e.code === ErrCode.SELECTOR);
    await assert.rejects(() => mkWeb(constEval({ ok: false, reason: 'not_select' })).web.select('#s', 'x', {}), (e) => e.code === ErrCode.SELECTOR);
    await assert.rejects(() => mkWeb(constEval({ ok: true })).web.select('#s', '', { mode: 'label', label: '  ' }), (e) => e.code === ErrCode.USER);
    await assert.rejects(() => mkWeb(constEval({ ok: true })).web.select('#s', '', { mode: 'multi', values: [] }), (e) => e.code === ErrCode.USER);
    await assert.rejects(() => mkWeb(constEval({ ok: true })).web.select('#s', 'x', { mode: 'nope' }), (e) => e.code === ErrCode.USER);
    await assert.rejects(() => mkWeb(constEval({ ok: false, reason: 'out_of_range', len: 2 })).web.select('#s', '', { mode: 'optionIndex', optionIndex: 5 }), (e) => e.code === ErrCode.SELECTOR);
    await assert.rejects(() => mkWeb(constEval({ ok: false, reason: 'not_multi' })).web.select('#s', '', { mode: 'multi', values: ['a'] }), (e) => e.code === ErrCode.USER);
  });

  it('check simple: check/uncheck/toggle', async () => {
    const w1 = mkWeb(stateEval({ checked: false }));
    assert.equal(await w1.web.check('#c', true), true);
    assert.equal(countOf(w1.calls, 'Input.dispatchMouseEvent'), 3);
    // toggle từ checked=true → target=false
    assert.equal(await mkWeb(stateEval({ checked: true })).web.check('#c', '', { mode: 'simple', action: 'toggle' }), false);
    // toggle từ checked=false → target=true
    assert.equal(await mkWeb(stateEval({ checked: false })).web.check('#c', '', { mode: 'simple', action: 'toggle' }), true);
  });
  it('check lỗi: not found / action lạ / mode lạ', async () => {
    await assert.rejects(() => mkWeb(() => null).web.check('#c', true), (e) => e.code === ErrCode.SELECTOR);
    await assert.rejects(() => mkWeb(stateEval({ checked: false })).web.check('#c', '', { mode: 'simple', action: 'nope' }), (e) => e.code === ErrCode.USER);
    await assert.rejects(() => mkWeb(stateEval({ checked: false })).web.check('#c', '', { mode: 'nope' }), (e) => e.code === ErrCode.USER);
  });
  it('check group', async () => {
    const r = await mkWeb(stateEval({ checked: false })).web.check('', '', { mode: 'group', checkboxes: [{ selector: '#a', action: 'check' }, {}] });
    assert.equal(r[0].checked, true);
    assert.equal(r[1].error, 'thiếu selector');
  });

  it('hover simple/sequence + mode lạ', async () => {
    const w = mkWeb(boxEval);
    assert.equal(await w.web.hover('#a', {}), true);
    assert.equal(countOf(w.calls, 'Input.dispatchMouseEvent'), 1);
    assert.deepEqual(await mkWeb(boxEval).web.hover('#a', { mode: 'sequence', items: [{ selector: '#a' }] }), [true]);
    await assert.rejects(() => mkWeb(boxEval).web.hover('#a', { mode: 'nope' }), (e) => e.code === ErrCode.USER);
    await assert.rejects(() => mkWeb(boxEval).web.hover('#a', { mode: 'sequence', items: [] }), (e) => e.code === ErrCode.USER);
  });

  it('click preCondition: enabled/disabled/textMatch', async () => {
    assert.equal(await mkWeb(stateEval({ disabled: false })).web.click('#a', { preCondition: { state: 'enabled' } }), true);
    await assert.rejects(() => mkWeb(stateEval({ disabled: true })).web.click('#a', { preCondition: { state: 'enabled' } }), (e) => e.code === ErrCode.SELECTOR);
    assert.equal(await mkWeb(stateEval({ text: 'hello' })).web.click('#a', { preCondition: { textMatch: 'hell' } }), true);
    await assert.rejects(() => mkWeb(stateEval({ text: 'hello' })).web.click('#a', { preCondition: { textMatch: 'zzz' } }), (e) => e.code === ErrCode.SELECTOR);
  });

  it('scroll element/page/infinite + lỗi', async () => {
    assert.equal(await mkWeb(() => true).web.scroll('#a', {}), true);
    await assert.rejects(() => mkWeb(() => false).web.scroll('#a', {}), (e) => e.code === ErrCode.SELECTOR);
    assert.equal(await mkWeb(() => true).web.scroll('', { mode: 'page', action: 'bottom' }), true);
    await assert.rejects(() => mkWeb(() => false).web.scroll('', { mode: 'page' }), (e) => e.code === ErrCode.USER);
    await assert.rejects(() => mkWeb(() => true).web.scroll('', { mode: 'nope' }), (e) => e.code === ErrCode.USER);
    await assert.rejects(() => mkWeb(() => null).web.scroll('', { mode: 'infinite' }), (e) => e.code === ErrCode.SELECTOR);
  });

  it('scroll infinite: dừng (noChange/bottom)', async () => {
    const evalFn = (expr) => {
      const e = String(expr);
      if (e.includes('scrollHeight')) return { h: 100, top: 0, ch: 100 };
      if (e.includes('scrollBy')) return true;
      return null;
    };
    const r = await mkWeb(evalFn).web.scroll('', { mode: 'infinite', waitTime: 1, maxScrolls: 5 });
    assert.ok(r.iterations >= 1);
    assert.ok(['noChange', 'bottom', 'maxScrolls'].includes(r.stopped));
  });
});
