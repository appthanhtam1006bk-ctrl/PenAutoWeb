// panels/if — render panel qua registry (actions bar + branch cards).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import '../src/ui/panels/if.js'; // side-effect: registerPanel('if')
import { getPanel } from '../src/ui/panelRegistry.js';

const panel = getPanel('if');
const ctx = () => ({ state: { openBindings: new Map() } });
const block = ({ branches = [], withDefault = false } = {}) => ({
  id: 'b1', type: 'if',
  params: { branches },
  containers: withDefault ? { default: [{ id: 'x', type: 'log', params: {} }] } : { 'branches.0.do': [] },
});

describe('if panel · render', () => {
  it('đã đăng ký', () => {
    assert.ok(panel && typeof panel.render === 'function');
  });
  it('actions bar + đếm nhánh', () => {
    const h = panel.render(block({ branches: [{ id: 'br1', cond: '{{ x }}' }] }), ctx());
    assert.ok(h.includes('if-actions-bar'));
    assert.ok(h.includes('data-if-add-branch'));
    assert.ok(h.includes('1 nhánh'));
    assert.ok(h.includes('if-branch-list'));
  });
  it('có default → "+ else"', () => {
    const h = panel.render(block({ branches: [{ id: 'br1' }], withDefault: true }), ctx());
    assert.ok(h.includes('+ else'));
  });
  it('0 nhánh → nút xoá disabled', () => {
    const h = panel.render(block({ branches: [] }), ctx());
    assert.ok(h.includes('0 nhánh'));
    assert.ok(/data-if-clear-all\s+disabled/.test(h));
  });
  it('b null → ""', () => {
    assert.equal(panel.render(null, ctx()), '');
  });
});
