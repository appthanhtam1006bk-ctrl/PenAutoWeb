// panels/_formPanel — makeFormPanel factory (dùng chung nhiều panel đơn giản).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { makeFormPanel } from '../src/ui/panels/_formPanel.js';
import { renderSimpleForm } from '../src/ui/panels/_formFields.js';
import { installDom } from './helpers.mjs';

describe('_formPanel · makeFormPanel', () => {
  it('type không hợp lệ → ném', () => {
    assert.throws(() => makeFormPanel(''), /phải là string/);
    assert.throws(() => makeFormPanel(null), /phải là string/);
    assert.throws(() => makeFormPanel(123), /phải là string/);
  });

  it('trả { render, bind }', () => {
    const p = makeFormPanel('log');
    assert.equal(typeof p.render, 'function');
    assert.equal(typeof p.bind, 'function');
  });

  it('render uỷ thác renderSimpleForm', () => {
    const b = { type: 'log', params: {} };
    const p = makeFormPanel('log');
    assert.equal(p.render(b, {}), renderSimpleForm(b, {}));
    assert.ok(p.render(b, {}).includes('data-fkey="_condition"'));
  });

  it('bind bind được khi có #pdFields (DOM stub)', () => {
    installDom();
    const p = makeFormPanel('log');
    assert.doesNotThrow(() => p.bind({ type: 'log', params: {} }, { renderTable() {} }));
  });

  it('bind không ném khi thiếu #pdFields', () => {
    const saved = globalThis.document;
    globalThis.document = { getElementById: () => null };
    try {
      const p = makeFormPanel('log');
      assert.doesNotThrow(() => p.bind({ type: 'log', params: {} }, {}));
    } finally {
      globalThis.document = saved;
    }
  });
});
