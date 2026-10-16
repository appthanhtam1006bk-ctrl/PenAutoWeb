// panels/_formFields — renderSimpleForm (pure) + bindSimpleFormEvents (DOM stub).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BLOCK_DEFS } from '../src/ui/blockDefs.js';
import { renderSimpleForm, bindSimpleFormEvents } from '../src/ui/panels/_formFields.js';
import { installDom } from './helpers.mjs';

describe('_formFields · renderSimpleForm', () => {
  it('b/type rỗng → ""', () => {
    assert.equal(renderSimpleForm(null), '');
    assert.equal(renderSimpleForm({}), '');
  });
  it('type không có định nghĩa → cảnh báo', () => {
    const html = renderSimpleForm({ type: 'nope_xyz', params: {} });
    assert.ok(html.includes('Không tìm thấy định nghĩa'));
  });
  it('render advanced fields (number/checkbox/text)', () => {
    const html = renderSimpleForm({ type: 'log', params: {} });
    assert.ok(html.includes('data-fkey="_waitBefore"'));
    assert.ok(html.includes('type="number"'));
    assert.ok(html.includes('data-fkey="_continueOnError"'));
    assert.ok(html.includes('type="checkbox"'));
    assert.ok(html.includes('data-fkey="_condition"'));
    assert.ok(html.includes('type="text"'));
  });
  it('escape giá trị (text field)', () => {
    const html = renderSimpleForm({ type: 'log', params: { _condition: '<x&y>' } });
    assert.ok(html.includes('&lt;x&amp;y&gt;'), 'phải escape < > &');
  });
  it('checkbox checked theo giá trị', () => {
    const on = renderSimpleForm({ type: 'log', params: { _continueOnError: true } });
    assert.ok(/data-fkey="_continueOnError"[^>]*checked/.test(on));
  });
  it('có action fields → divider "Tùy chọn nâng cao"', () => {
    const t = Object.keys(BLOCK_DEFS).find((k) => (BLOCK_DEFS[k].fields || []).length > 0);
    if (!t) return; // không có block nào có fields → bỏ qua
    const html = renderSimpleForm({ type: t, params: {} });
    assert.ok(html.includes('pf-adv-divider'));
  });
});

describe('_formFields · bindSimpleFormEvents', () => {
  it('không ném khi root/ctx rỗng', () => {
    installDom();
    assert.doesNotThrow(() => bindSimpleFormEvents(null, { type: 'log', params: {} }, {}));
    assert.doesNotThrow(() => bindSimpleFormEvents({ querySelectorAll: () => [] }, null, {}));
  });
  it('chạy trên DOM stub (không ném)', () => {
    installDom();
    const root = { querySelectorAll: () => [] };
    assert.doesNotThrow(() => bindSimpleFormEvents(root, { type: 'log', params: {} }, { renderTable() {} }));
  });
});
