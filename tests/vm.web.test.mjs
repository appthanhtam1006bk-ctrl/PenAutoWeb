// ============================================================
// VM — WEB ACTION STEPS (qua VM với adapters.web MOCK)
// Mục tiêu: che vùng vm.js chưa được test (navigate/click/input/select/check/
//           hover/scroll/upload/screenshot/extract/wait/dialog/log) + lớp
//           runStepWithAdvanced (_condition/_retry/_timeout/_continueOnError).
// Kiểm tra CONTRACT VM → adapter: method nào được gọi, tham số nào.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { VM } from '../src/core/vm/vm.js';
import { setVaultProvider } from '../src/core/expression/evaluator.js';
import { markSensitive } from '../src/shared/sensitive.js';

const WEB_METHODS = [
  'navigate', 'click', 'input', 'select', 'check', 'hover', 'scroll', 'upload',
  'screenshot', 'extract', 'waitFor', 'waitNav', 'waitNet', 'waitAny', 'dialog',
];

function mockWeb(over = {}) {
  const calls = [];
  const web = {};
  for (const m of WEB_METHODS) {
    web[m] = async (...args) => {
      calls.push([m, ...args]);
      return typeof over[m] === 'function' ? over[m](...args) : over[m];
    };
  }
  const find = (m) => calls.filter((c) => c[0] === m);
  return { web, calls, find, last: (m) => [...calls].reverse().find((c) => c[0] === m) };
}

async function run(steps, over = {}) {
  const { web, calls, find, last } = mockWeb(over);
  const events = [];
  const vm = new VM({
    adapters: { web },
    logger: { debug() {}, info() {}, warn() {}, error() {} },
    storage: {},
    onEvent: (e) => events.push(e),
  });
  vm.register({ id: 'main', inputs: {}, steps });
  const result = await vm.run('main', {});
  return { result, calls, find, last, events, vm };
}

const retVar = (name, valueType = 'string') =>
  ({ type: 'return', mode: 'value', value: { valueType, value: '{{ ' + name + ' }}' } });

// ─────────────── NAVIGATE ───────────────
describe('VM web · navigate', () => {
  it('simple → web.navigate(url, {mode:simple})', async () => {
    const { last } = await run([{ type: 'navigate', mode: 'simple', simple: { url: 'https://a.com', waitUntil: 'domcontentloaded' } }]);
    const c = last('navigate');
    assert.equal(c[1], 'https://a.com');
    assert.equal(c[2].mode, 'simple');
    assert.equal(c[2].waitUntil, 'domcontentloaded');
  });
  it('relative → web.navigate("", {relative})', async () => {
    const { last } = await run([{ type: 'navigate', mode: 'relative', relative: { base: 'https://a.com', path: '/x' } }]);
    const c = last('navigate');
    assert.equal(c[1], '');
    assert.equal(c[2].mode, 'relative');
    assert.equal(c[2].relative.path, '/x');
  });
  it('history → web.navigate("", {history.action})', async () => {
    const { last } = await run([{ type: 'navigate', mode: 'history', history: { action: 'forward' } }]);
    assert.equal(last('navigate')[2].history.action, 'forward');
  });
  it('flat cũ (url trần) được wrap thành simple', async () => {
    const { last } = await run([{ type: 'navigate', url: 'https://legacy.com' }]);
    const c = last('navigate');
    assert.equal(c[1], 'https://legacy.com');
    assert.equal(c[2].mode, 'simple');
  });
  it('mode sai → ném lỗi', async () => {
    await assert.rejects(() => run([{ type: 'navigate', mode: 'bogus', simple: { url: 'x' } }]), /mode không hợp lệ/);
  });
});

// ─────────────── CLICK ───────────────
describe('VM web · click', () => {
  it('simple → web.click(selector, {index})', async () => {
    const { last } = await run([{ type: 'click', mode: 'simple', simple: { selector: '#btn', index: 2 } }]);
    const c = last('click');
    assert.equal(c[1], '#btn');
    assert.equal(c[2].index, 2);
  });
  it('simple thiếu selector → ném lỗi', async () => {
    await assert.rejects(() => run([{ type: 'click', mode: 'simple', simple: { selector: '' } }]), /thiếu selector/);
  });
  it('conditional → pre-check state rồi click', async () => {
    const { find, last } = await run([{
      type: 'click', mode: 'conditional',
      conditional: { selector: '#c', index: 1, preCondition: { state: 'visible' }, waitAfter: { kind: 'none' } },
    }]);
    assert.ok(find('waitFor').length >= 1, 'phải gọi web.waitFor cho pre-check state');
    const c = last('click');
    assert.equal(c[1], '#c');
  });
  it('conditional enabled + attr disabled → ném SELECTOR', async () => {
    await assert.rejects(() => run([{
      type: 'click', mode: 'conditional',
      conditional: { selector: '#c', index: 1, preCondition: { state: 'enabled' }, waitAfter: { kind: 'none' } },
    }], { extract: () => 'disabled' }), /element bị disabled/);
  });
  it('sequence → web.click cho từng item', async () => {
    const { find } = await run([{
      type: 'click', mode: 'sequence',
      sequence: { items: [{ selector: '#a' }, { selector: '#b' }] },
    }]);
    const sels = find('click').map((c) => c[1]);
    assert.deepEqual(sels, ['#a', '#b']);
  });
});

// ─────────────── INPUT ───────────────
describe('VM web · input', () => {
  it('text → web.input(selector, value, {mode:text})', async () => {
    const { last } = await run([{ type: 'input', mode: 'text', text: { selector: '#u', value: 'hello' } }]);
    const c = last('input');
    assert.equal(c[1], '#u');
    assert.equal(c[2], 'hello');
    assert.equal(c[3].mode, 'text');
  });
  it('sequence (nested đầy đủ) → giữ sequence', async () => {
    const { last } = await run([{
      type: 'input', mode: 'sequence',
      text: { selector: '', index: 1, value: '', clear: true },
      sequence: { selector: '#u', index: 1, sequence: [{ key: 'A' }] },
      mixed: { selector: '', index: 1, text: '', parseMacros: true },
    }]);
    const c = last('input');
    assert.equal(c[2], '');
    assert.equal(c[3].mode, 'sequence');
    assert.equal(c[3].sequence.length, 1);
  });
  it('sequence (flat legacy: sequence là array) → giữ sequence', async () => {
    const { last } = await run([{ type: 'input', mode: 'sequence', selector: '#u', sequence: [{ key: 'A' }] }]);
    assert.equal(last('input')[3].sequence.length, 1);
  });
  it('mixed → web.input với text + parseMacros', async () => {
    const { last } = await run([{ type: 'input', mode: 'mixed', mixed: { selector: '#u', text: 'hi' } }]);
    assert.equal(last('input')[3].mode, 'mixed');
    assert.equal(last('input')[3].text, 'hi');
  });
  it('flat cũ (selector/value trần) được wrap', async () => {
    const { last } = await run([{ type: 'input', selector: '#u', value: 'v' }]);
    const c = last('input');
    assert.equal(c[1], '#u');
    assert.equal(c[2], 'v');
  });
});

// ─────────────── SELECT / CHECK / HOVER / SCROLL / UPLOAD ───────────────
describe('VM web · select', () => {
  it('value', async () => {
    const { last } = await run([{ type: 'select', mode: 'value', value: { selector: '#s', value: 'v1' } }]);
    assert.equal(last('select')[1], '#s');
    assert.equal(last('select')[2], 'v1');
  });
  it('label', async () => {
    const { last } = await run([{ type: 'select', mode: 'label', label: { selector: '#s', label: 'Xanh' } }]);
    assert.equal(last('select')[2], undefined);
    assert.equal(last('select')[3].mode, 'label');
    assert.equal(last('select')[3].label, 'Xanh');
  });
  it('optionIndex', async () => {
    const { last } = await run([{ type: 'select', mode: 'optionIndex', optionIndex: { selector: '#s', optionIndex: 3 } }]);
    assert.equal(last('select')[3].optionIndex, 3);
  });
  it('multi', async () => {
    const { last } = await run([{ type: 'select', mode: 'multi', multi: { selector: '#s', values: ['a', 'b'] } }]);
    assert.deepEqual(last('select')[3].values, ['a', 'b']);
  });
});

describe('VM web · check', () => {
  it('simple check', async () => {
    const { last } = await run([{ type: 'check', mode: 'simple', simple: { selector: '#c', action: 'check' } }]);
    assert.equal(last('check')[1], '#c');
    assert.equal(last('check')[2], undefined);
    assert.equal(last('check')[3].action, 'check');
  });
  it('group', async () => {
    const { last } = await run([{ type: 'check', mode: 'group', group: { checkboxes: [{ selector: '#a', action: 'check' }] } }]);
    assert.equal(last('check')[1], null);
    assert.equal(last('check')[3].mode, 'group');
    assert.equal(last('check')[3].checkboxes.length, 1);
  });
  it('group rỗng → ném lỗi', async () => {
    await assert.rejects(() => run([{ type: 'check', mode: 'group', group: { checkboxes: [] } }]), /checkboxes rỗng/);
  });
});

describe('VM web · hover', () => {
  it('simple', async () => {
    const { last } = await run([{ type: 'hover', mode: 'simple', simple: { selector: '#h' } }]);
    assert.equal(last('hover')[1], '#h');
  });
  it('sequence → web.hover(null, {mode:sequence, items})', async () => {
    const { last } = await run([{
      type: 'hover', mode: 'sequence',
      simple: { selector: '', index: 1 }, conditional: { selector: '', index: 1 },
      sequence: { items: [{ selector: '#a' }, { selector: '#b' }] },
    }]);
    const c = last('hover');
    assert.equal(c[1], null);
    assert.equal(c[2].mode, 'sequence');
    assert.equal(c[2].items.length, 2);
  });
  it('sequence rỗng → ném lỗi', async () => {
    await assert.rejects(() => run([{
      type: 'hover', mode: 'sequence',
      simple: { selector: '', index: 1 }, conditional: { selector: '', index: 1 },
      sequence: { items: [] },
    }]), /items rỗng/);
  });
});

describe('VM web · scroll', () => {
  it('element', async () => {
    const { last } = await run([{ type: 'scroll', mode: 'element', element: { selector: '#e', to: 'top' } }]);
    assert.equal(last('scroll')[1], '#e');
    assert.equal(last('scroll')[2].to, 'top');
  });
  it('page', async () => {
    const { last } = await run([{ type: 'scroll', mode: 'page', page: { action: 'bottom' } }]);
    assert.equal(last('scroll')[1], null);
    assert.equal(last('scroll')[2].mode, 'page');
  });
  it('infinite', async () => {
    const { last } = await run([{ type: 'scroll', mode: 'infinite', infinite: { maxScrolls: 3 } }]);
    assert.equal(last('scroll')[2].maxScrolls, 3);
  });
});

describe('VM web · upload', () => {
  it('file', async () => {
    const { last } = await run([{ type: 'upload', mode: 'file', file: { selector: '#f', path: '/tmp/a.png' } }]);
    assert.equal(last('upload')[1], '#f');
    assert.equal(last('upload')[2], '/tmp/a.png');
  });
  it('base64', async () => {
    const { last } = await run([{ type: 'upload', mode: 'base64', base64: { selector: '#f', base64: 'AAA', filename: 'a.png' } }]);
    assert.equal(last('upload')[2], null);
    assert.equal(last('upload')[3].mode, 'base64');
  });
});

// ─────────────── SCREENSHOT (gán biến) ───────────────
describe('VM web · screenshot', () => {
  it('viewport → gán biến `as` + trả dataUrl', async () => {
    const { result, last } = await run(
      [{ type: 'screenshot', mode: 'viewport', viewport: { as: 'shot', format: 'png' } }, retVar('shot')],
      { screenshot: () => 'data:image/png;base64,AAA' }
    );
    assert.equal(last('screenshot')[1].mode, 'viewport');
    assert.equal(result, 'data:image/png;base64,AAA');
  });
  it('element truyền selector', async () => {
    const { last } = await run([{ type: 'screenshot', mode: 'element', element: { selector: '#x', as: 's' } }]);
    assert.equal(last('screenshot')[1].selector, '#x');
  });
  it('sequence → map as→dataUrl', async () => {
    const { result } = await run(
      [{ type: 'screenshot', mode: 'sequence', viewport: { as: 'v' }, sequence: { items: [{ selector: '#a', as: 'x' }] } }, retVar('x')],
      { screenshot: () => [{ as: 'x', dataUrl: 'D' }] }
    );
    assert.equal(result, 'D');
  });
  it('sequence rỗng → ném lỗi', async () => {
    await assert.rejects(() => run([{ type: 'screenshot', mode: 'sequence', viewport: { as: 'v' }, sequence: { items: [] } }]), /items rỗng/);
  });
});

// ─────────────── EXTRACT ───────────────
describe('VM web · extract', () => {
  it('legacy: web.extract(selector, step) + gán as', async () => {
    const { result, last } = await run(
      [{ type: 'extract', selector: '#t', as: 'txt' }, retVar('txt')],
      { extract: () => 'hello' }
    );
    assert.equal(last('extract')[1], '#t');
    assert.equal(result, 'hello');
  });
  it('bindings: gán nhiều biến + transforms', async () => {
    const { result } = await run(
      [{
        type: 'extract',
        extractBindings: [
          { name: 'A', as: 'a', selector: '#a', mode: 'text', transforms: [{ type: 'upper' }] },
          { name: 'B', as: 'b', selector: '#b', mode: 'text' },
        ],
      }, retVar('a')],
      { extract: () => 'ab' }
    );
    assert.equal(result, 'AB'); // transform upper đã áp dụng
  });
  it('binding required rỗng → ném DATA', async () => {
    await assert.rejects(() => run([{
      type: 'extract',
      extractBindings: [{ name: 'A', as: 'a', selector: '#a', required: true, defaultValue: null }],
    }], { extract: () => '' }), /required/);
  });
});

// ─────────────── WAIT ───────────────
describe('VM web · wait', () => {
  it('element', async () => {
    const { last } = await run([{ type: 'wait', mode: 'element', selector: '#w', timeout: 1234 }]);
    assert.equal(last('waitFor')[1], '#w');
    assert.equal(last('waitFor')[2].timeout, 1234);
  });
  it('element thiếu selector → ném lỗi', async () => {
    await assert.rejects(() => run([{ type: 'wait', mode: 'element' }]), /thiếu 'selector'/);
  });
  it('nav', async () => {
    const { last } = await run([{ type: 'wait', mode: 'nav' }]);
    assert.equal(last('waitNav')[1].waitUntil, 'load');
  });
  it('net', async () => {
    const { last } = await run([{ type: 'wait', mode: 'net', urlPattern: '/api/x' }]);
    assert.equal(last('waitNet')[1], '/api/x');
  });
  it('net thiếu urlPattern → ném lỗi', async () => {
    await assert.rejects(() => run([{ type: 'wait', mode: 'net' }]), /thiếu 'urlPattern'/);
  });
  it('any → web.waitAny + gán as/asLabel', async () => {
    const { find, result } = await run(
      [{ type: 'wait', mode: 'any', selectors: ['#a', '#b'], as: 'sel', asLabel: 'lbl' }, retVar('sel')],
      { waitAny: () => ({ selector: '#b', label: 'B' }) }
    );
    assert.ok(find('waitAny').length === 1);
    assert.equal(result, '#b');
  });
  it('any không selector → ném lỗi', async () => {
    await assert.rejects(() => run([{ type: 'wait', mode: 'any', selectors: [] }]), /ít nhất 1 selector/);
  });
});

// ─────────────── DIALOG / LOG / SLEEP ───────────────
describe('VM web · dialog', () => {
  it('confirm gọi web.dialog', async () => {
    const { find, last } = await run([{ type: 'dialog', mode: 'confirm', confirm: { title: 'X' } }]);
    assert.equal(find('dialog').length, 1);
    assert.equal(last('dialog')[1].mode, 'confirm');
  });
});

describe('VM web · log/sleep', () => {
  it('log không lỗi', async () => {
    await run([{ type: 'log', mode: 'message', message: { text: 'hi' } }]);
  });
  it('sleep fixed', async () => {
    await run([{ type: 'sleep', mode: 'fixed', fixed: { ms: 1 } }]);
  });
});

// ─────────────── runStepWithAdvanced: retry / timeout / continueOnError / condition ───────────────
describe('VM · runStepWithAdvanced', () => {
  it('_condition={{ false }} → bỏ qua step (không gọi adapter)', async () => {
    const { find } = await run([{ type: 'click', mode: 'simple', simple: { selector: '#a' }, _condition: '{{ false }}' }]);
    assert.equal(find('click').length, 0);
  });

  it('_retry → thử lại tới thành công', async () => {
    let n = 0;
    const { find } = await run(
      [{ type: 'click', mode: 'simple', simple: { selector: '#a' }, _retry: 2, _retryDelay: 1 }],
      { click: () => { n++; if (n < 2) throw new Error('tạm lỗi'); return 'ok'; } }
    );
    assert.equal(find('click').length, 2, 'phải thử lại 1 lần');
  });

  it('_timeout → ném TIMEOUT', async () => {
    await assert.rejects(() => run(
      [{ type: 'click', mode: 'simple', simple: { selector: '#a' }, _timeout: 15 }],
      { click: () => new Promise(() => {}) }
    ), /Timeout 15ms/);
  });

  it('_continueOnError → lỗi bị bỏ qua', async () => {
    const { events } = await run(
      [{ type: 'click', mode: 'simple', simple: { selector: '#a' }, _continueOnError: true }],
      { click: () => { throw new Error('boom'); } }
    );
    assert.ok(events.some((e) => e.type === 'step.start'));
  });

  it('lỗi adapter → phát step.error + ném ra ngoài', async () => {
    const events = [];
    const vm = new VM({
      adapters: { web: mockWeb({ click: () => { throw new Error('adapter fail'); } }).web },
      logger: { debug() {}, info() {}, warn() {}, error() {} },
      storage: {},
      onEvent: (e) => events.push(e),
    });
    vm.register({ id: 'main', inputs: {}, steps: [{ type: 'click', mode: 'simple', simple: { selector: '#a' } }] });
    await assert.rejects(() => vm.run('main', {}), /adapter fail/);
    assert.ok(events.some((e) => e.type === 'step.error'), 'phải phát step.error');
  });
});

// ─────────────── abort ───────────────
describe('VM · abort', () => {
  it('abort trước khi chạy → RpaError ABORTED', async () => {
    const events = [];
    const vm = new VM({
      adapters: { web: mockWeb().web },
      logger: { debug() {}, info() {}, warn() {}, error() {} },
      storage: {}, onEvent: (e) => events.push(e),
    });
    vm.register({ id: 'main', inputs: {}, steps: [{ type: 'log', mode: 'message', message: { text: 'x' } }] });
    vm.abort();
    await assert.rejects(() => vm.run('main', {}), /abort/i);
  });
});

// ─────────────── Vault ↔ runtime: redaction (v3.99.0) ───────────────
describe('VM · vault redaction', () => {
  it('step.end redact bí mật nhưng flow result vẫn dùng được', async () => {
    setVaultProvider((name) => markSensitive({ password: 'secret', host: 'db.local' }));
    try {
      const { result, events } = await run([
        { type: 'set', mode: 'value', valueType: 'string', value: '{{ vault("db").password }}', var: 'pw' },
        retVar('pw'),
      ]);
      assert.equal(String(result), 'secret', 'flow result phải giữ giá trị thật để flow dùng tiếp');
      const endSet = events.find((e) => e.type === 'step.end' && e.step.var === 'pw');
      assert.ok(endSet, 'phải có step.end cho set/pw');
      assert.equal(endSet.result, '***', 'event step.end phải redact');
    } finally {
      setVaultProvider(null);
    }
  });

  it('không có provider → vault() ném lỗi rõ ràng', async () => {
    await assert.rejects(
      () => run([
        { type: 'set', mode: 'value', valueType: 'string', value: '{{ vault("x").password }}', var: 'pw' },
      ]),
      /provider/
    );
  });
});
