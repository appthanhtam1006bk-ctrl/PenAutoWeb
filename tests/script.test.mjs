// ============================================================
// Script master action (v3.112.0) — TS stripper, expression builder,
// schema, compile/migrate/decompile, VM → adapter contract, panel.
// ============================================================
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { installDom, panelHooks, eq } from './helpers.mjs';

import { stripTypeScript, looksLikeTypeScript } from '../src/core/script/tsStrip.js';
import {
  buildScriptExpression, buildAppExpression, buildExpression, buildCleanupExpression
} from '../src/core/script/scriptCode.js';
import { validateScenario } from '../src/core/ir/schema.js';
import * as bd from '../src/ui/blockDefs.js';
import { decompileStep } from '../src/ui/designer.core.js';
import { VM } from '../src/core/vm/vm.js';

const V = (steps) => validateScenario({ id: 't.t', name: 'T', steps });
const step = (type) => bd.compileBlock(bd.createBlock(type));

// ─── Fake page context cho buildExpression ──────────────────
function fakeEl() {
  return {
    id: '', style: { cssText: '' }, textContent: '', firstChild: null, parentNode: null,
    children: [],
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    removeChild(c) {
      const i = this.children.indexOf(c);
      if (i >= 0) this.children.splice(i, 1);
      c.parentNode = null;
      return c;
    },
    attachShadow() { const s = fakeEl(); this.shadow = s; return s; },
    set innerHTML(v) { this._html = v; },
    get innerHTML() { return this._html || ''; }
  };
}

let savedGlobals = null;
function installPage() {
  const body = fakeEl();
  savedGlobals = {
    window: globalThis.window, document: globalThis.document, Node: globalThis.Node
  };
  globalThis.window = globalThis;
  globalThis.document = {
    body, documentElement: fakeEl(),
    createElement: () => fakeEl(),
    querySelector: () => null,
    querySelectorAll: () => []
  };
  globalThis.Node = class {};
  return body;
}
function restorePage() {
  if (!savedGlobals) return;
  globalThis.window = savedGlobals.window;
  globalThis.document = savedGlobals.document;
  globalThis.Node = savedGlobals.Node;
  savedGlobals = null;
}
const runExpr = (expr) => new Function('return (' + expr + ')')();

// ============================================================
// TS STRIPPER
// ============================================================
describe('script · tsStrip', () => {
  it('looksLikeTypeScript nhận diện cơ bản', () => {
    assert.equal(looksLikeTypeScript('const n: number = 1;'), true);
    assert.equal(looksLikeTypeScript('interface A { x: string }'), true);
    assert.equal(looksLikeTypeScript('const n = 1;'), false);
  });

  it('bỏ interface + type alias', () => {
    const out = stripTypeScript('interface A { x: string }\ntype B = number;\nconst n = 1;');
    assert.ok(!out.includes('interface'));
    assert.ok(!out.includes('type B'));
    assert.ok(out.includes('const n = 1'));
  });

  it('bỏ annotation biến/param/return', () => {
    const out = stripTypeScript('const n: number = 1;\nfunction f(a: string): number { return a.length; }');
    assert.ok(!out.includes(': number'));
    assert.ok(!out.includes(': string'));
    assert.ok(/const n\s*=\s*1/.test(out));
    assert.ok(/function f\(a\s*\)/.test(out));
  });

  it('bỏ enum → object freeze chạy được', () => {
    const out = stripTypeScript('enum Color { Red, Green = 5, Blue = "b" }');
    assert.ok(!out.includes('enum'));
    assert.ok(out.includes('Object.freeze'));
    const Color = new Function(out + '\nreturn Color;')();
    assert.equal(Color.Red, 'Red');
    assert.equal(Color.Green, 5);
    assert.equal(Color.Blue, 'b');
  });

  it('bỏ generic + param property + non-null + as/satisfies', () => {
    const src = [
      'class A implements X {',
      '  private count: number = 0;',
      '  readonly name?: string;',
      '  get(): number { return this.count!; }',
      '}',
      'const g = <T,>(x: T): T => x;',
      'const v = (1 as number) satisfies number;'
    ].join('\n');
    const out = stripTypeScript(src);
    assert.ok(!out.includes('implements'));
    assert.ok(!out.includes('private'));
    assert.ok(!out.includes(': number'));
    assert.ok(!out.includes('<T,>'));
    assert.ok(!out.includes(' as number'));
    assert.ok(!out.includes('satisfies'));
    assert.ok(out.includes('this.count;'));
  });

  it('bỏ import type + giữ import thường', () => {
    const modA = './a';
    const modB = './b';
    const src = `import type { A } from "${modA}";\nimport { b, type C } from "${modB}";\nreturn b;`;
    const out = stripTypeScript(src);
    assert.ok(!out.includes('import type'));
    assert.ok(!out.includes('type C'));
    assert.ok(/import \{ b,?\s*\}/.test(out));
  });

  it('giữ nguyên toán tử so sánh + object literal', () => {
    const src = 'const q = a < b ? { x: c } : { x: d };';
    assert.equal(stripTypeScript(src).replace(/\s+/g, ' ').trim(), src);
  });

  it('code sau strip chạy được', () => {
    const out = stripTypeScript('interface P { n: number }\nconst p: P = { n: 2 };\nreturn p.n * 21;');
    assert.equal(new Function(out)(), 42);
  });
});

// ============================================================
// EXPRESSION BUILDER
// ============================================================
describe('script · scriptCode', () => {
  let body;
  before(() => { body = installPage(); });
  after(() => restorePage());

  it('script expression: args + return', async () => {
    const expr = buildScriptExpression({ code: 'return args.a + 1;', args: { a: 41 } });
    assert.equal(await runExpr(expr), 42);
  });

  it('script expression: async/await + serialize', async () => {
    const expr = buildScriptExpression({
      code: 'const v = await Promise.resolve({ ok: true }); return v;'
    });
    assert.deepEqual(await runExpr(expr), { ok: true });
  });

  it('script expression: lỗi runtime → reject', async () => {
    const expr = buildScriptExpression({ code: 'throw new Error("boom");' });
    await assert.rejects(() => runExpr(expr), /boom/);
  });

  it('script expression: ctx helpers có query/log/sleep', async () => {
    const expr = buildScriptExpression({
      code: 'return [typeof ctx.query, typeof ctx.log, typeof ctx.sleep];'
    });
    assert.deepEqual(await runExpr(expr), ['function', 'function', 'function']);
  });

  it('app expression: mount overlay + cleanup tự động', async () => {
    const expr = buildAppExpression({
      html: '<b>hi</b>', css: 'b{color:red}',
      code: 'ctx.root.appendChild(document.createElement("i")); return 7;',
      mount: 'overlay', keepAlive: false
    });
    const out = await runExpr(expr);
    assert.equal(out.result, 7);
    assert.equal(out.kept, false);
    assert.equal(body.children.length, 0, 'overlay phải được dọn');
  });

  it('app expression: keepAlive giữ registry, cleanup thủ công', async () => {
    const expr = buildAppExpression({ html: '<b>x</b>', code: '', mount: 'overlay', keepAlive: true });
    const out = await runExpr(expr);
    assert.equal(out.kept, true);
    assert.equal(Object.keys(globalThis.window.__pawApps).length, 1);
    const n = await runExpr(buildCleanupExpression());
    assert.equal(n, 1);
    assert.equal(Object.keys(globalThis.window.__pawApps).length, 0);
    assert.equal(body.children.length, 0);
  });

  it('app expression: element mount thiếu selector → throw', () => {
    const expr = buildAppExpression({ html: 'x', code: '', mount: 'element', selector: '#nope' });
    assert.throws(() => runExpr(expr), /không tìm thấy element mount/);
  });

  it('buildExpression chọn đúng mode', () => {
    assert.ok(buildExpression({ mode: 'script', code: 'return 1;' }).includes('__pawMakeCtx'));
    assert.ok(buildExpression({ mode: 'app', app: { html: '<i></i>' } }).includes('__pawApps'));
  });
});

// ============================================================
// SCHEMA
// ============================================================
describe('script · schema', () => {
  it('nested js hợp lệ', () => {
    assert.deepEqual(V([{
      type: 'script', mode: 'js',
      js: { code: 'return 1;', args: '{}', as: 'r', await: true, world: 'auto' },
      ts: { code: '', args: '{}', as: 'r', await: true, world: 'auto' },
      app: { html: '', css: '', code: '', args: '{}', as: 'app', mount: 'overlay', selector: '', keepAlive: false, world: 'page' }
    }]), []);
  });

  it('legacy flat hợp lệ', () => {
    assert.deepEqual(V([{ type: 'script', code: 'return 1;', as: 'r' }]), []);
  });

  it('code rỗng → lỗi', () => {
    const e = V([{ type: 'script', mode: 'js', js: { code: '   ' } }]);
    assert.ok(e.some(x => x.includes('không được rỗng')));
  });

  it('mode lạ → lỗi', () => {
    const e = V([{ type: 'script', mode: 'nope', js: { code: 'x' } }]);
    assert.ok(e.some(x => x.includes('"mode" không hợp lệ')));
  });

  it('as không phải identifier → lỗi', () => {
    const e = V([{ type: 'script', mode: 'js', js: { code: 'x', as: '1bad' } }]);
    assert.ok(e.some(x => x.includes('identifier')));
  });

  it('args sai kiểu → lỗi', () => {
    const e = V([{ type: 'script', mode: 'js', js: { code: 'x', args: 5 } }]);
    assert.ok(e.some(x => x.includes('"args"')));
  });

  it('app mount element thiếu selector → lỗi', () => {
    const e = V([{ type: 'script', mode: 'app', app: { html: '<b></b>', code: '', mount: 'element' } }]);
    assert.ok(e.some(x => x.includes('selector')));
  });

  it('app rỗng html+css+code → lỗi', () => {
    const e = V([{ type: 'script', mode: 'app', app: { html: '', css: '', code: '' } }]);
    assert.ok(e.some(x => x.includes('html') || x.includes('không được rỗng')));
  });

  it('default createBlock chưa nhập code → báo lỗi (bắt buộc code)', () => {
    assert.ok(V([step('script')]).some(x => x.includes('không được rỗng')));
  });
});

// ============================================================
// COMPILE / MIGRATE / DECOMPILE
// ============================================================
describe('script · compile/migrate/decompile', () => {
  it('createBlock có đủ 3 sub-object + defaults', () => {
    const b = bd.createBlock('script');
    assert.equal(b.params.mode, 'js');
    assert.equal(b.params.js.as, 'result');
    assert.equal(b.params.app.mount, 'overlay');
    assert.equal(b.params.app.keepAlive, false);
  });

  it('migrate legacy flat → nested, fixed-point', () => {
    const flat = { type: 'script', code: 'return 1;', args: '{}', as: 'r', world: 'page', timeout: 5000 };
    const once = bd.migrateFlatToNested(JSON.parse(JSON.stringify(flat)));
    assert.ok(bd.isNestedStep(once));
    assert.equal(once.mode, 'js');
    assert.equal(once.js.code, 'return 1;');
    assert.equal(once.js.world, 'page');
    assert.equal(once.js.timeout, 5000);
    assert.equal(once.code, undefined);
    assert.ok(eq(bd.migrateFlatToNested(JSON.parse(JSON.stringify(once))), once));
  });

  it('decompile nested giữ nguyên mode + sub config', () => {
    const s = {
      type: 'script', mode: 'app',
      app: { html: '<b></b>', css: 'b{}', code: 'return 1;', mount: 'element', selector: '#x', keepAlive: true, world: 'page' }
    };
    const b = decompileStep(JSON.parse(JSON.stringify(s)));
    assert.equal(b.type, 'script');
    assert.equal(b.params.mode, 'app');
    assert.equal(b.params.app.selector, '#x');
    assert.equal(b.params.app.keepAlive, true);
    const back = bd.compileBlock(b);
    assert.equal(back.type, 'script');
    assert.equal(back.app.keepAlive, true);
  });

  it('decompile legacy flat giữ code', () => {
    const b = decompileStep({ type: 'script', code: 'return 9;' });
    assert.equal(b.params.js.code, 'return 9;');
  });
});

// ============================================================
// VM → ADAPTER CONTRACT
// ============================================================
describe('script · VM', () => {
  async function run(steps, runScript) {
    const calls = [];
    const web = {
      runScript: async (payload) => { calls.push(payload); return runScript ? runScript(payload) : undefined; }
    };
    const vm = new VM({
      adapters: { web },
      logger: { debug() {}, info() {}, warn() {}, error() {} },
      storage: {}, onEvent() {}
    });
    vm.register({ id: 'main', inputs: {}, steps });
    const result = await vm.run('main', {});
    return { result, calls };
  }

  it('js nested → payload + lưu biến as', async () => {
    const { result, calls } = await run([
      { type: 'script', mode: 'js', js: { code: 'return 5;', args: { x: 1 }, as: 'got', await: true, world: 'auto' } },
      { type: 'return', mode: 'value', value: { valueType: 'number', value: '{{ got }}' } }
    ], () => 5);
    assert.equal(result, 5);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].mode, 'script');
    assert.equal(calls[0].code, 'return 5;');
    assert.deepEqual(calls[0].args, { x: 1 });
    assert.equal(calls[0].world, 'auto');
  });

  it('ts nested → strip type trước khi gửi', async () => {
    const { calls } = await run([
      { type: 'script', mode: 'ts', ts: { code: 'const n: number = 2; return n;', as: 'r' } }
    ]);
    assert.ok(!calls[0].code.includes(': number'));
    assert.ok(/const n\s*=\s*2/.test(calls[0].code));
  });

  it('app nested → payload.app + keepAlive', async () => {
    const { calls } = await run([
      { type: 'script', mode: 'app', app: { html: '<b></b>', css: 'b{}', code: 'return 1;', mount: 'overlay', keepAlive: true, world: 'page' } }
    ], () => ({ id: 'x', kept: true }));
    assert.equal(calls[0].mode, 'app');
    assert.equal(calls[0].app.html, '<b></b>');
    assert.equal(calls[0].app.keepAlive, true);
    assert.equal(calls[0].keepAlive, true);
    assert.equal(calls[0].world, 'page');
  });

  it('legacy flat → wrap js', async () => {
    const { calls } = await run([{ type: 'script', code: 'return 3;', as: 'r', world: 'isolated' }]);
    assert.equal(calls[0].mode, 'script');
    assert.equal(calls[0].world, 'isolated');
  });

  it('mode lạ → lỗi', async () => {
    await assert.rejects(
      () => run([{ type: 'script', mode: 'bogus', js: { code: 'x' } }]),
      /mode không hợp lệ/
    );
  });

  it('code rỗng → lỗi trước khi gọi adapter', async () => {
    await assert.rejects(
      () => run([{ type: 'script', mode: 'js', js: { code: '  ' } }]),
      /không được rỗng/
    );
  });
});

// ============================================================
// PANEL
// ============================================================
installDom();

const panels = await import('../src/ui/designer.panels.js');
const { state } = await import('../src/ui/designer.state.js');
const { getPanel } = await import('../src/ui/panelRegistry.js');
const { getPanelCtx } = await import('../src/ui/designer.panels.ctx.js');

describe('script · panel', () => {
  const MIN = { sheets: [{ name: 'S1', rows: 20, cols: 10, cells: {}, formats: {}, borders: {} }], activeSheet: 'S1', namedRanges: {} };

  before(() => { panels.setHooks(panelHooks()); });

  function render(params) {
    const b = bd.createBlock('script');
    if (params) Object.assign(b.params, params);
    state.workbook = MIN;
    state.blocks = [b];
    state.selectedId = b.id;
    state.meta = state.meta || { id: 't.t', name: 'T' };
    return getPanel('script').render(b, getPanelCtx());
  }

  it('render mode js: mode-note + textarea + world', () => {
    const html = render({ mode: 'js', js: { ...bd.SCRIPT_JS_DEFAULTS, code: 'return 1;' } });
    assert.ok(html.includes('class="pf-mode-note"'));
    assert.ok(html.includes('<b>JavaScript</b>'));
    assert.ok(html.includes('data-scr-field="code"'));
    assert.ok(html.includes('data-scr-field="world"'));
    assert.ok(html.includes('data-scr-mode="ts"'));
  });

  it('render mode ts: nhãn TypeScript', () => {
    const html = render({ mode: 'ts', ts: { ...bd.SCRIPT_TS_DEFAULTS, code: 'const n: number = 1;' } });
    assert.ok(html.includes('<b>TypeScript</b>'));
    assert.ok(html.includes('Type được bỏ trước khi chạy'));
  });

  it('render mode app: html/css/code + mount + keepAlive', () => {
    const html = render({
      mode: 'app',
      app: { ...bd.SCRIPT_APP_DEFAULTS, html: '<b>x</b>', keepAlive: true }
    });
    assert.ok(html.includes('<b>App / Game</b>'));
    assert.ok(html.includes('data-scr-field="html"'));
    assert.ok(html.includes('data-scr-field="css"'));
    assert.ok(html.includes('data-scr-field="mount"'));
    assert.ok(html.includes('data-scr-field="keepAlive"'));
    assert.ok(html.includes('checked'));
  });

  it('escape code trong textarea', () => {
    const html = render({ mode: 'js', js: { ...bd.SCRIPT_JS_DEFAULTS, code: 'return "<img onerror=x>";' } });
    assert.ok(!html.includes('<img'));
    assert.ok(html.includes('&lt;img'));
  });
});
