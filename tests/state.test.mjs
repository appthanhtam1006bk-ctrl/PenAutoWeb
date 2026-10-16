// designer.state — undo/redo bounded + dedupe.
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { state, pushUndo, undo, redo, clearUndoHistory } from '../src/ui/designer.state.js';

function reset() {
  state.blocks = [];
  state.selectedId = null;
  state.selectedIds = new Set();
  clearUndoHistory();
  state._lastUndoHash = '';
}

describe('undo/redo', () => {
  beforeEach(reset);

  it('rỗng → undo/redo false', () => {
    assert.equal(undo(), false);
    assert.equal(redo(), false);
  });
  it('push → sửa → undo khôi phục blocks', () => {
    state.blocks = [{ id: 'b-1', type: 'click', params: {}, containers: {} }];
    pushUndo();
    state.blocks = [];
    assert.equal(undo(), true);
    assert.equal(state.blocks.length, 1);
    assert.equal(state.blocks[0].id, 'b-1');
  });
  it('undo rồi redo đi tiếp', () => {
    state.blocks = [{ id: 'b-1', type: 'click', params: {}, containers: {} }];
    pushUndo();
    state.blocks = [{ id: 'b-2', type: 'input', params: {}, containers: {} }];
    assert.equal(undo(), true);
    assert.equal(state.blocks[0].id, 'b-1');
    assert.equal(redo(), true);
    assert.equal(state.blocks[0].id, 'b-2');
  });
  it('push trùng snapshot không tăng stack (dedupe)', () => {
    state.blocks = [{ id: 'b-1', type: 'click', params: {}, containers: {} }];
    pushUndo();
    pushUndo();
    assert.equal(state.undoStack.length, 1);
  });
  it('push mới xóa redoStack', () => {
    state.blocks = [{ id: 'b-1', type: 'click', params: {}, containers: {} }];
    pushUndo();
    state.blocks = [];
    undo();
    state.blocks = [{ id: 'b-3', type: 'log', params: {}, containers: {} }];
    pushUndo();
    assert.equal(redo(), false);
  });
  it('hard cap stack (không phình vô hạn)', async () => {
    const { LIMITS } = await import('../src/shared/constants.js');
    const cap = LIMITS.UNDO_STACK_MAX || 100;
    for (let i = 0; i < cap + 20; i++) {
      state.blocks = [{ id: 'b-' + i, type: 'click', params: {}, containers: {} }];
      pushUndo();
    }
    assert.ok(state.undoStack.length <= cap, `stack=${state.undoStack.length} cap=${cap}`);
  });
});
