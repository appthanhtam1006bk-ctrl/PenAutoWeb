// ============================================================
// notify — test (shared/notify.js) với DOM stub tối giản
// Mỗi test dùng module import TƯƠI (cache-bust) để có state sạch.
// ============================================================

// ─── DOM stub ───
class El {
  constructor(tag = 'div') {
    this.tagName = tag;
    this.nodeType = 1;
    this._children = [];
    this.dataset = {};
    this.style = new Proxy({}, { get: (o, k) => (k === 'setProperty' ? () => {} : o[k]), set: (o, k, v) => { o[k] = v; return true; } });
    this._classes = new Set();
    this._listeners = {};
    this._attrs = {};
    this.hidden = false;
    this.textContent = '';
    this._innerHTML = '';
    this.parentNode = null;
    this._id = null;
    this._qcache = new Map();
    this.classList = {
      add: (...c) => c.forEach((x) => this._classes.add(x)),
      remove: (...c) => c.forEach((x) => this._classes.delete(x)),
      toggle: (c, f) => { const on = f === undefined ? !this._classes.has(c) : !!f; on ? this._classes.add(c) : this._classes.delete(c); return on; },
      contains: (c) => this._classes.has(c),
    };
  }
  get className() { return [...this._classes].join(' '); }
  set className(v) { this._classes = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get id() { return this._id; }
  set id(v) { this._id = v; if (doc) doc._ids.set(v, this); }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(v) { this._innerHTML = String(v); }
  get children() { return this._children; }
  get childNodes() { return this._children; }
  get offsetWidth() { return 10; }
  get offsetHeight() { return 10; }
  appendChild(c) { c.parentNode = this; this._children.push(c); return c; }
  removeChild(c) { const i = this._children.indexOf(c); if (i >= 0) this._children.splice(i, 1); c.parentNode = null; return c; }
  addEventListener(t, fn) { (this._listeners[t] = this._listeners[t] || []).push(fn); }
  removeEventListener(t, fn) { const a = this._listeners[t]; if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } }
  dispatch(t, ev = {}) { (this._listeners[t] || []).forEach((fn) => fn(ev)); }
  setAttribute(k, v) { this._attrs[k] = v; }
  getAttribute(k) { return this._attrs[k] ?? null; }
  focus() {}
  querySelector(sel) { if (!this._qcache.has(sel)) this._qcache.set(sel, new El('stub')); return this._qcache.get(sel); }
  querySelectorAll(sel) {
    const out = [];
    const grab = (re, attr) => { re.lastIndex = 0; let m; while ((m = re.exec(this._innerHTML))) { const b = new El('button'); b.dataset[attr] = m[1]; out.push(b); } };
    if (sel === '[data-paw-action]') grab(/data-paw-action="(\d+)"/g, 'pawAction');
    else if (sel === '[data-paw-banner-action]') grab(/data-paw-banner-action="(\d+)"/g, 'pawBannerAction');
    this._lastQA = out;
    return out;
  }
}

const doc = {
  _ids: new Map(),
  _keyHandlers: [],
  body: new El('body'),
  head: new El('head'),
  documentElement: new El('html'),
  createElement: (t) => new El(t),
  getElementById: (id) => doc._ids.get(id) || null,
  addEventListener(type, fn) { if (type === 'keydown') doc._keyHandlers.push(fn); },
  querySelector: () => null,
  querySelectorAll: () => [],
};
globalThis.document = doc;
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.requestAnimationFrame = (cb) => { try { cb(); } catch {} };

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const root = (id) => doc.getElementById(id);
const toastEls = () => root('pawNotifyToasts').children;
const lastToast = () => toastEls()[toastEls().length - 1];

let seq = 0;
async function freshNotify() {
  doc._ids.clear();
  doc._keyHandlers.length = 0;
  doc.body = new El('body');
  const mod = await import(`../src/shared/notify.js?t=${++seq}`);
  return mod.notify;
}

describe('notify — init', () => {
  it('tạo đủ container + idempotent', async () => {
    const notify = await freshNotify();
    notify.init();
    notify.init();
    assert.ok(root('pawNotifyStyle'));
    assert.ok(root('pawNotifyProgress'));
    assert.ok(root('pawNotifyBanner'));
    assert.ok(root('pawNotifyToasts'));
  });
});

describe('notify — toast', () => {
  it('toast cơ bản: kind + nội dung + SVG icon', async () => {
    const notify = await freshNotify();
    notify.toast('ok', 'Tiêu đề', 'Nội dung');
    const el = lastToast();
    assert.equal(el.dataset.kind, 'ok');
    assert.match(el.innerHTML, /Tiêu đề/);
    assert.match(el.innerHTML, /Nội dung/);
    assert.match(el.innerHTML, /<svg/);
    assert.ok(el.classList.contains('paw-toast'));
  });

  it('kind lạ → fallback info (icon info)', async () => {
    const notify = await freshNotify();
    notify.toast('weird', 'T');
    assert.match(lastToast().innerHTML, /circle cx="8"/);
  });

  it('glyph ⚠ trong message → SVG (không còn ký tự thô)', async () => {
    const notify = await freshNotify();
    notify.toast('warn', 'T', '\u26A0 Cảnh báo');
    const el = lastToast();
    assert.match(el.innerHTML, /<svg/);
    assert.equal(el.innerHTML.includes('\u26A0'), false);
  });

  it('dedup theo id: toast cũ bị dismiss', async () => {
    const notify = await freshNotify();
    notify.toast('info', 'A', null, { id: 'dup' });
    const first = lastToast();
    notify.toast('info', 'B', null, { id: 'dup' });
    assert.ok(first.classList.contains('paw-hide'));
  });

  it('quá MAX_TOASTS → toast cũ nhất bị dismiss', async () => {
    const notify = await freshNotify();
    for (let i = 0; i < 6; i++) notify.toast('info', 'T' + i);
    assert.ok(toastEls()[0].classList.contains('paw-hide'));
  });

  it('actions: click gọi onClick + dismiss', async () => {
    const notify = await freshNotify();
    let clicked = 0;
    notify.toast('info', 'T', null, { actions: [{ label: 'Đồng ý', onClick: () => { clicked++; } }] });
    const el = lastToast();
    assert.equal(el._lastQA.length, 1);
    el._lastQA[0].dispatch('click', { stopPropagation() {} });
    assert.equal(clicked, 1);
    assert.ok(el.classList.contains('paw-hide'));
  });

  it('API dismiss trả về đóng được toast', async () => {
    const notify = await freshNotify();
    const api = notify.toast('ok', 'T');
    const el = lastToast();
    api.dismiss();
    assert.ok(el.classList.contains('paw-hide'));
  });

  it('icon override', async () => {
    const notify = await freshNotify();
    notify.toast('info', 'T', null, { icon: '<svg id="custom"></svg>' });
    assert.match(lastToast().innerHTML, /id="custom"/);
  });

  it('ESC đóng khi chỉ có 1 toast', async () => {
    const notify = await freshNotify();
    notify.toast('ok', 'T');
    const el = lastToast();
    doc._keyHandlers.forEach((h) => h({ key: 'Escape' }));
    assert.ok(el.classList.contains('paw-hide'));
  });
});

describe('notify — banner', () => {
  it('show → visible, hide → ẩn sau delay', async () => {
    const notify = await freshNotify();
    notify.banner.show('warn', 'Cảnh báo');
    assert.equal(notify.banner.isVisible(), true);
    assert.equal(root('pawNotifyBanner').dataset.kind, 'warn');
    notify.banner.hide();
    await sleep(240);
    assert.equal(notify.banner.isVisible(), false);
  });

  it('dismissible=false → không có nút close', async () => {
    const notify = await freshNotify();
    notify.banner.show('error', 'X', { dismissible: false });
    assert.equal(root('pawNotifyBanner').innerHTML.includes('paw-banner-close'), false);
  });

  it('action click gọi onClick', async () => {
    const notify = await freshNotify();
    let clicked = 0;
    notify.banner.show('info', 'X', { actions: [{ label: 'OK', onClick: () => { clicked++; } }] });
    const b = root('pawNotifyBanner');
    assert.equal(b._lastQA.length, 1);
    b._lastQA[0].dispatch('click', {});
    assert.equal(clicked, 1);
  });
});

describe('notify — progress', () => {
  it('start/update/stop', async () => {
    const notify = await freshNotify();
    notify.progress.start('Đang chạy');
    const pr = root('pawNotifyProgress');
    assert.equal(pr.hidden, false);
    const label = pr.querySelector('.paw-progress-label');
    assert.equal(label.textContent, 'Đang chạy');

    notify.progress.update(50, 'Nửa chừng');
    const bar = pr.querySelector('.paw-progress-bar');
    assert.equal(bar.style.width, '50%');
    assert.match(label.innerHTML, /50%/);

    notify.progress.stop();
    await sleep(240);
    assert.equal(pr.hidden, true);
  });

  it('update khi chưa start → tự show', async () => {
    const notify = await freshNotify();
    notify.progress.update(10, 'x');
    const pr = root('pawNotifyProgress');
    assert.equal(pr.hidden, false);
  });
});
