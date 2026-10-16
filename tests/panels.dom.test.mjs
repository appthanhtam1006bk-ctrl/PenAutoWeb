// panels runtime với DOM giả — bắt ReferenceError (thiếu import) và
// bao phủ đúng nhánh từng lỗi production (timestamp truthy).
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { installDom, panelHooks } from './helpers.mjs';

installDom();

const panels = await import('../src/ui/designer.panels.js');
const { state } = await import('../src/ui/designer.state.js');
const core = await import('../src/ui/designer.core.js');

before(() => {
  panels.setHooks(panelHooks());
  core.decompileScenario({
    id: 't.t', name: 'T',
    steps: [
      { type: 'set', mode: 'value', var: 'unusedVar', valueType: 'string', value: 'x' },
      { type: 'click', mode: 'simple', simple: { selector: '#a', index: 1 } },
    ],
  });
});

describe('render với state rỗng', () => {
  it('renderPanel/bindDetailNote/badge không throw', () => {
    state.selectedId = null;
    panels.renderPanel();
    panels.bindDetailNote();
    panels.updateDetailTabBadge();
  });
  it('3 tab + toolbar bind không throw', () => {
    panels.renderVarsTab();
    panels.renderConfigTab();
    panels.bindVarsToolbar();
    panels.bindConfigTab();
  });
});

describe('đường production (hồi quy v3.20.1-hotfix)', () => {
  it('renderMetadata với timestamp truthy (fmtRelativeTime/fmtDateTime)', () => {
    state._justSaved = Date.now() - 120000;
    state._storedScenario = { __createdAt: Date.now() - 3600000, __modifiedAt: Date.now() - 60000 };
    panels.renderConfigTab();
  });
  it('renderPanel với block thật', () => {
    state.selectedId = state.blocks[0].id;
    panels.renderPanel();
  });
  it('cross-chunk qua registry: bulkDeleteUnused', () => {
    panels.renderers.bulkDeleteUnused(['unusedVar']);
  });
  it('jumpToBlock (thật + missing)', () => {
    panels.jumpToBlock(state.blocks[0].id);
    panels.jumpToBlock('nope');
  });
  it('updateRuntimeVarFromEvent (noop + dialog custom)', () => {
    panels.updateRuntimeVarFromEvent(null);
    panels.updateRuntimeVarFromEvent({
      type: 'step.end',
      step: { type: 'dialog', mode: 'custom', as: 'r', asAction: 'a', __blockId: 'b-1' },
      result: { button: 'ok', value: 'v' },
    });
  });
});
