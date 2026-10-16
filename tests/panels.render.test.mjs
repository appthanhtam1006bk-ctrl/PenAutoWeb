// ============================================================
// Panels — render/bind cho MỌI loại block (bao phủ 32 panel)
// Dùng DOM giả + hooks giả; mục tiêu: mọi panel render + bind không throw.
// ============================================================
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { installDom, panelHooks } from './helpers.mjs';

installDom();

const panels = await import('../src/ui/designer.panels.js');
const { state } = await import('../src/ui/designer.state.js');
const bd = await import('../src/ui/blockDefs.js');

before(() => {
  panels.setHooks(panelHooks());
});

const TYPES = Object.keys(bd.BLOCK_DEFS);
const MIN = { sheets: [{ name: 'S1', rows: 20, cols: 10, cells: {}, formats: {}, borders: {} }], activeSheet: 'S1', namedRanges: {} };

describe('panels — render + bind cho mọi loại block', () => {
  assert.ok(TYPES.length >= 27, `chỉ có ${TYPES.length} loại block`);
  for (const type of TYPES) {
    it(`render + bind: ${type}`, () => {
      const b = bd.createBlock(type);
      state.workbook = MIN;
      state.blocks = [b];
      state.selectedId = b.id;
      state.meta = state.meta || { id: 't.t', name: 'T' };

      const html = panels.renderPanel();
      assert.ok(html == null || typeof html === 'string', type);
      panels.bindDetailNote();
      panels.updateDetailTabBadge();
    });
  }
});

describe('panels — tab Biến + Thông tin + toolbar', () => {
  it('renderVarsTab / renderConfigTab / bind toolbar không throw', () => {
    state.selectedId = null;
    panels.renderVarsTab();
    panels.renderConfigTab();
    panels.bindVarsToolbar();
    panels.bindConfigTab();
  });

  it('renderPanel với nhiều block + chọn lần lượt', () => {
    const a = bd.createBlock('if');
    const b = bd.createBlock('forEach');
    const c = bd.createBlock('try');
    a.containers = { then: [b.id], else: [] };
    state.blocks = [a, b, c];
    for (const id of [a.id, b.id, c.id]) {
      state.selectedId = id;
      panels.renderPanel();
      panels.bindDetailNote();
    }
  });
});
