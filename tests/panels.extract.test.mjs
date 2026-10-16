// panels/extract — render panel qua registry (hàm private, test qua entry render).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import '../src/ui/panels/extract.js'; // side-effect: registerPanel('extract')
import { getPanel } from '../src/ui/panelRegistry.js';

const ctx = () => ({ state: { openBindings: new Map() } });
const block = (bindings) => ({ id: 'b-1', type: 'extract', params: { extractBindings: bindings } });
const panel = getPanel('extract');

describe('extract panel · render', () => {
  it('đã đăng ký panel', () => {
    assert.ok(panel && typeof panel.render === 'function' && typeof panel.bind === 'function');
  });

  it('không có binding → empty state', () => {
    const html = panel.render(block([]), ctx());
    assert.ok(html.includes('ex-empty'));
    assert.ok(html.includes('0/0 binding enabled'));
    assert.ok(html.includes('data-ex-add-binding'));
  });

  it('binding text → card + summary selector + {{as}}', () => {
    const html = panel.render(block([{ id: 'b1', mode: 'text', selector: '#x', as: 'v', enabled: true }]), ctx());
    assert.ok(html.includes('data-bind-id="b1"'));
    assert.ok(html.includes('#x'));
    assert.ok(html.includes('{{ v }}'));
    assert.ok(html.includes('1/1 binding enabled'));
  });

  it('attr + transforms → summary', () => {
    const html = panel.render(block([{ id: 'b2', mode: 'attr', selector: '#a', attr: 'href', as: 'h', transforms: [{ type: 'trim' }] }]), ctx());
    assert.ok(html.includes('attr: href'));
    assert.ok(html.includes('1 transform'));
  });

  it('binding disabled → class disabled + đếm enabled', () => {
    const html = panel.render(block([{ id: 'b3', mode: 'text', selector: '#z', as: 'z', enabled: false }]), ctx());
    assert.ok(html.includes('disabled'));
    assert.ok(html.includes('0/1 binding enabled'));
  });

  it('b thiếu params / null → ""', () => {
    assert.equal(panel.render({ id: 'b', type: 'extract' }, ctx()), '');
    assert.equal(panel.render(null, ctx()), '');
  });
});
