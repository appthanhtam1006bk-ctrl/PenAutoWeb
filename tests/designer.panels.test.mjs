// designer.panels — facade contract: đủ export + registry populate + ctx shape.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as panels from '../src/ui/designer.panels.js';

describe('facade exports (12 contract)', () => {
  for (const n of ['setHooks', 'getPanelCtx', 'renderPanel', 'bindDetailNote', 'updateDetailTabBadge',
    'renderVarsTab', 'jumpToBlock', 'updateRuntimeVarFromEvent', 'bindVarsToolbar',
    'renderConfigTab', 'bindConfigTab', 'toggleInputsJsonView', 'toggleLiveMode']) {
    it(`export ${n}`, () => assert.equal(typeof panels[n], 'function'));
  }
  it('bulkDeleteUnused vẫn private', () => {
    assert.ok(!('bulkDeleteUnused' in panels));
  });
});

describe('renderers registry (populate ở import-time)', () => {
  for (const n of ['renderPanel', 'renderConfigTab', 'jumpToBlock', 'bulkDeleteUnused']) {
    it(`registry ${n}`, () => assert.equal(typeof panels.renderers[n], 'function'));
  }
});

describe('getPanelCtx', () => {
  it('shape bridge đủ dùng cho panels/*.js', () => {
    panels.setHooks({ renderAll() {}, renderTable() {} });
    const ctx = panels.getPanelCtx();
    assert.ok(ctx.state && typeof ctx.state === 'object');
    for (const n of ['renderPanel', 'renderTable', 'renderAll', 'setMasterStatus', 'findBlock', 'send'])
      assert.equal(typeof ctx[n], 'function', n);
  });
});
