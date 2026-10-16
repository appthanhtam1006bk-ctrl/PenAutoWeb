// ============================================================
// Panels — TƯƠNG TÁC (bind + sự kiện DOM)
// DOM harness nhỏ: parse innerHTML của #pdFields theo attribute selector,
// cache element để giữ listener, cho phép dispatch click/blur.
// ============================================================

function parseAttrs(tagStr) {
  const attrs = {};
  const re = /([\w:-]+)(?:\s*=\s*"([^"]*)")?/g;
  let m; re.lastIndex = 0;
  while ((m = re.exec(tagStr))) attrs[m[1]] = m[2] === undefined ? '' : m[2];
  return attrs;
}
function toDataset(attrs) {
  const ds = {};
  for (const k of Object.keys(attrs)) {
    if (k.startsWith('data-')) ds[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = attrs[k];
  }
  return ds;
}
function matchEl(el, sel) {
  const attrM = sel.match(/\[([^\]=]+)(?:=["']([^"']*)["'])?\]/);
  if (attrM) {
    const val = el._attrs[attrM[1]];
    if (val === undefined) return false;
    return attrM[2] === undefined || val === attrM[2];
  }
  const clsM = sel.match(/\.([\w-]+)/);
  if (clsM) return (el._attrs.class || '').split(/\s+/).includes(clsM[1]);
  const tagM = sel.match(/^([a-zA-Z][\w-]*)/);
  if (tagM) return el.tagName.toLowerCase() === tagM[1].toLowerCase();
  return false;
}
class MiniEl {
  constructor(tag = 'div') {
    this.tagName = tag; this.nodeType = 1; this._attrs = {}; this.dataset = {};
    this.value = ''; this.checked = false; this.type = ''; this.hidden = false;
    this.textContent = ''; this.children = []; this.style = {}; this.selectedIndex = 0;
    this.classList = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
    this._listeners = {}; this._cache = new Map(); this.parentNode = null;
  }
  set innerHTML(v) { this._html = String(v); this._cache.clear(); }
  get innerHTML() { return this._html || ''; }
  get offsetWidth() { return 10; } get offsetHeight() { return 10; }
  addEventListener(t, fn) { (this._listeners[t] = this._listeners[t] || []).push(fn); }
  removeEventListener() {}
  dispatch(t, ev = {}) { (this._listeners[t] || []).forEach((fn) => fn(ev)); }
  focus() {} blur() {}
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  closest() { return null; }
  setAttribute(k, v) { this._attrs[k] = String(v); }
  getAttribute(k) { return this._attrs[k] ?? null; }
  removeAttribute() {}
  appendChild(c) { return c; } removeChild(c) { return c; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  querySelectorAll(sel) {
    if (this._cache.has(sel)) return this._cache.get(sel);
    const out = [];
    const tagRe = /<([a-zA-Z][\w-]*)((?:\s+[^>]*)?)>/g;
    let m;
    while ((m = tagRe.exec(this._html || ''))) {
      const attrs = parseAttrs(m[2]);
      const el = new MiniEl(m[1]);
      el._attrs = attrs;
      el.dataset = toDataset(attrs);
      if (attrs.type) el.type = attrs.type;
      if (attrs.value !== undefined) el.value = attrs.value;
      if (matchEl(el, sel)) out.push(el);
    }
    this._cache.set(sel, out);
    return out;
  }
}

const els = new Map();
const qcache = new Map();
globalThis.document = {
  getElementById: (id) => { if (!els.has(id)) els.set(id, new MiniEl('div')); return els.get(id); },
  querySelector: (sel) => { if (!qcache.has(sel)) qcache.set(sel, new MiniEl('div')); return qcache.get(sel); },
  querySelectorAll: () => [],
  createElement: (t) => new MiniEl(t),
  addEventListener() {}, removeEventListener() {},
  body: new MiniEl('body'), head: new MiniEl('head'), documentElement: new MiniEl('html'),
  execCommand() { return true; },
};
globalThis.window = { innerWidth: 1200, innerHeight: 800, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), getComputedStyle: () => ({}) };
try { Object.defineProperty(globalThis, 'navigator', { value: { clipboard: { writeText: async () => {} } }, configurable: true }); } catch {}
globalThis.requestAnimationFrame = (cb) => { try { cb(); } catch {} };

import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';

const panels = await import('../src/ui/designer.panels.js');
const { state } = await import('../src/ui/designer.state.js');
const bd = await import('../src/ui/blockDefs.js');
const { panelHooks } = await import('./helpers.mjs');

before(() => { panels.setHooks(panelHooks()); });
const pdFields = () => globalThis.document.getElementById('pdFields');

describe('panels — tương tác (bind + sự kiện)', () => {
  it('forEach: click nút mode → đổi b.params.mode', () => {
    const b = bd.createBlock('forEach');
    state.blocks = [b]; state.selectedId = b.id;
    panels.renderPanel(); // render + bind

    const btns = pdFields().querySelectorAll('[data-fe-mode]');
    assert.ok(btns.length > 0, 'phải có nút mode');
    const target = btns.find((x) => x.dataset.feMode && x.dataset.feMode !== b.params.mode);
    assert.ok(target, 'có mode khác mode hiện tại');
    target.dispatch('click', {});
    assert.equal(b.params.mode, target.dataset.feMode);
  });

  it('forEach: blur field "list" → cập nhật b.params.array.list', () => {
    const b = bd.createBlock('forEach');
    b.params.mode = 'array';
    b.params.array = b.params.array || { list: '', as: 'it', indexAs: '', filter: '', limit: 0, reverse: false };
    state.blocks = [b]; state.selectedId = b.id;
    panels.renderPanel();

    const fields = pdFields().querySelectorAll('[data-fe-field]');
    const listEl = fields.find((x) => x.dataset.feField === 'list');
    assert.ok(listEl, 'có field list');
    listEl.value = '{{ items }}';
    listEl.dispatch('blur', {});
    assert.equal(b.params.array.list, '{{ items }}');
  });

  it('quét: render + bind MỌI loại block với DOM thật (không throw)', () => {
    for (const type of Object.keys(bd.BLOCK_DEFS)) {
      const b = bd.createBlock(type);
      state.workbook = { sheets: [{ name: 'S1', rows: 20, cols: 10, cells: {}, formats: {}, borders: {} }], activeSheet: 'S1', namedRanges: {} };
      state.blocks = [b]; state.selectedId = b.id;
      assert.doesNotThrow(() => { panels.renderPanel(); panels.bindDetailNote(); panels.updateDetailTabBadge(); }, type);
    }
  });

  it('try/multiCatch: render <datalist id="try-codes-datalist"> từ KNOWN_CODES', () => {
    const b = bd.createBlock('try');
    b.params.mode = 'multiCatch';
    b.params.multiCatch = { catchers: [{ id: 'c1', matchCode: 'E_TIMEOUT', as: 'e', do: [] }] };
    state.blocks = [b]; state.selectedId = b.id;
    panels.renderPanel();
    const html = pdFields().innerHTML;
    assert.match(html, /id="try-codes-datalist"/);
    assert.match(html, /list="try-codes-datalist"/);
    assert.match(html, /<option value="E_TIMEOUT">/);
    assert.match(html, /<option value="E_ABORTED">/);
  });

  it('quét type × mode: KHÔNG có "NaN" trong HTML (bắt template literal vỡ)', () => {
    const MODES = ['simple', 'array', 'object', 'range', 'times', 'condition', 'doWhile', 'until',
      'value', 'label', 'optionIndex', 'multi', 'text', 'sequence', 'mixed', 'element', 'page',
      'infinite', 'viewport', 'fullpage', 'region', 'custom', 'multiCatch', 'withFinally',
      'retryCatch', 'fixed', 'exponential', 'conditional', 'any', 'net', 'nav', 'preset',
      'message', 'structured', 'expression', 'from', 'output', 'chain', 'parallel', 'alert',
      'confirm', 'prompt', 'notify', 'reload', 'back', 'forward', 'relative', 'history'];
    const bad = [];
    for (const type of Object.keys(bd.BLOCK_DEFS)) {
      for (const mode of MODES) {
        const b = bd.createBlock(type);
        b.params.mode = mode;
        state.workbook = { sheets: [{ name: 'S1', rows: 20, cols: 10, cells: {}, formats: {}, borders: {} }], activeSheet: 'S1', namedRanges: {} };
        state.blocks = [b]; state.selectedId = b.id;
        panels.renderPanel();
        const html = pdFields().innerHTML;
        if (html.includes('NaN')) bad.push(`${type}/${mode}`);
      }
    }
    assert.deepEqual(bad, []);
  });

  it('tab Biến + Thông tin: KHÔNG có "NaN" trong DOM (template vỡ)', () => {
    els.clear();
    const blocks = ['set', 'if', 'forEach', 'table', 'call'].map((t) => bd.createBlock(t));
    state.blocks = blocks;
    state.selectedId = blocks[0].id;
    state.meta = { id: 't.t', name: 'T', version: '1.0.0' };
    state.workbook = { sheets: [{ name: 'S1', rows: 20, cols: 10, cells: { A1: 1 }, formats: {}, borders: {} }], activeSheet: 'S1', namedRanges: {} };
    panels.renderPanel();
    panels.renderVarsTab();
    panels.renderConfigTab();
    const bad = [];
    for (const [id, el] of els) {
      if (el && typeof el.innerHTML === 'string' && el.innerHTML.includes('NaN')) bad.push(id);
    }
    assert.deepEqual(bad, []);
  });
});
