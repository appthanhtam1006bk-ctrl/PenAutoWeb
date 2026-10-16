// panels/table — render panel qua registry (các subtab).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import '../src/ui/panels/table.js'; // side-effect: registerPanel('table')
import { getPanel } from '../src/ui/panelRegistry.js';

const panel = getPanel('table');
const WB = { activeSheet: 'S1', sheets: [{ name: 'S1', rows: 3, cols: 3, cells: { A1: 'x' }, isDoc: false }] };
const ctx = (tab = 'workbook') => ({ state: { tableSubtabs: new Map([['b1', tab]]) } });
const block = (params = {}) => ({
  id: 'b1', type: 'table',
  params: { workbook: WB, readBindings: [], writeBindings: [], ...params },
});

describe('table panel · render', () => {
  it('đã đăng ký', () => {
    assert.ok(panel && typeof panel.render === 'function');
  });
  it('subtab workbook → preview sheet', () => {
    const h = panel.render(block(), ctx('workbook'));
    assert.ok(h.includes('subtabs'));
    assert.ok(h.includes('data-subtab="workbook"'));
    assert.ok(h.includes('sheet-preview'));
    assert.ok(h.includes('S1'));
  });
  it('workbook rỗng → "Chưa có bảng tính"', () => {
    const h = panel.render(block({ workbook: { sheets: [] } }), ctx('workbook'));
    assert.ok(h.includes('Chưa có bảng tính'));
  });
  it('các subtab read/write/advanced render được', () => {
    for (const tab of ['read', 'write', 'advanced']) {
      const h = panel.render(block(), ctx(tab));
      assert.equal(typeof h, 'string');
      assert.ok(h.includes('subtabs'));
      assert.ok(h.includes(`data-subtab="${tab}"`));
    }
  });
});
