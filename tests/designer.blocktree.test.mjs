// designer.core — BlockTree + selection + factory (đang chưa được test).
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../src/ui/designer.state.js';
import {
  findPath, findBlock, removeBlock, insertAfter, indentBlock, outdentBlock,
  moveUp, moveDown, makeBlock, reId, flatten,
  setSingleSelection, toggleSelection, clearSelection, getSelectedInOrder, rangeSelection,
} from '../src/ui/designer.core.js';

function reset() {
  state.blocks = [];
  state.selectedId = null;
  state.selectedIds = new Set();
  state.anchorId = null;
  state.selectedBranchPath = null;
  state.collapsed = new Set();
  state.flatBlockIds = [];
}

/** forEach block có container 'do' (dùng cho test tree) + con click. */
function forEachWith(child) {
  const p = makeBlock('forEach');
  p.containers = { do: child ? [child] : [] };
  return p;
}

describe('makeBlock / reId', () => {
  it('makeBlock tạo block đủ field', () => {
    const b = makeBlock('click');
    assert.equal(b.type, 'click');
    assert.ok(b.id && b.params && typeof b.params === 'object');
    assert.equal(b.enabled, true);
    assert.equal(b.note, '');
    assert.equal(b.delay, 0);
  });
  it('reId đổi id + đệ quy containers', () => {
    const p = makeBlock('if'); const c = makeBlock('click');
    p.containers = { 'branches.0.do': [c], default: [] };
    const old = [p.id, c.id];
    reId(p);
    assert.notEqual(p.id, old[0]);
    assert.notEqual(c.id, old[1]);
    assert.ok(p.id.startsWith('b-') && c.id.startsWith('b-'));
  });
});

describe('findPath / findBlock / removeBlock / insertAfter', () => {
  beforeEach(reset);
  it('findPath đệ quy + chain', () => {
    const p = forEachWith(makeBlock('click'));
    state.blocks = [p];
    const c = p.containers.do[0];
    const r = findPath(c.id);
    assert.equal(r.block, c);
    assert.equal(r.chain.length, 1);
    assert.equal(findBlock(c.id), c);
    assert.equal(findBlock('nope'), null);
  });
  it('removeBlock xoá + trả block', () => {
    const c = makeBlock('click'); const p = forEachWith(c);
    state.blocks = [p];
    assert.equal(removeBlock(c.id), c);
    assert.equal(p.containers.do.length, 0);
    assert.equal(removeBlock('nope'), null);
  });
  it('insertAfter (có ref) + push (không ref)', () => {
    const a = makeBlock('click'); const b = makeBlock('log'); state.blocks = [a];
    insertAfter(a.id, b);
    assert.deepEqual(state.blocks.map((x) => x.id), [a.id, b.id]);
    const z = makeBlock('log');
    insertAfter('nope', z);
    assert.equal(state.blocks[state.blocks.length - 1], z);
  });
});

describe('moveUp / moveDown / indent / outdent', () => {
  beforeEach(reset);
  it('moveUp/moveDown', () => {
    const a = makeBlock('click'), b = makeBlock('log'), c = makeBlock('log');
    state.blocks = [a, b, c];
    assert.equal(moveDown(a.id), true);
    assert.deepEqual(state.blocks.map((x) => x.id), [b.id, a.id, c.id]);
    assert.equal(moveUp(a.id), true);
    assert.deepEqual(state.blocks.map((x) => x.id), [a.id, b.id, c.id]);
    assert.equal(moveUp(a.id), false);
    assert.equal(moveDown(c.id), false);
  });
  it('indentBlock đưa vào container anh trước', () => {
    const p = makeBlock('forEach'); const c = makeBlock('click'); state.blocks = [p, c];
    assert.equal(indentBlock(c.id), true);
    assert.equal(state.blocks.length, 1);
    assert.ok(Object.values(p.containers).some((arr) => arr.includes(c)));
  });
  it('indentBlock phải false khi không có anh trước', () => {
    const c = makeBlock('click'); state.blocks = [c];
    assert.equal(indentBlock(c.id), false);
  });
  it('outdentBlock kéo con ra ngoài', () => {
    const c = makeBlock('click'); const p = forEachWith(c); state.blocks = [p];
    assert.equal(outdentBlock(c.id), true);
    assert.deepEqual(state.blocks.map((x) => x.id), [p.id, c.id]);
  });
  it('outdentBlock phải false khi ở gốc', () => {
    const a = makeBlock('click'); state.blocks = [a];
    assert.equal(outdentBlock(a.id), false);
  });
});

describe('flatten', () => {
  beforeEach(reset);
  it('leaf → chỉ block (không end)', () => {
    const a = makeBlock('log'); state.blocks = [a];
    const out = []; flatten(state.blocks, 0, out);
    const blocks = out.filter((r) => r.kind === 'block').map((r) => r.block.id);
    assert.deepEqual(blocks, [a.id]);
  });
  it('nested: con xuất hiện + end của container; collapsed thì ẩn', () => {
    const c = makeBlock('click'); const p = forEachWith(c); state.blocks = [p];
    let out = []; flatten(state.blocks, 0, out);
    let ids = out.filter((r) => r.kind === 'block').map((r) => r.block.id);
    assert.ok(ids.includes(p.id) && ids.includes(c.id));
    assert.ok(out.some((r) => r.kind === 'end' && r.block.id === p.id));
    state.collapsed.add(p.id);
    out = []; flatten(state.blocks, 0, out);
    ids = out.filter((r) => r.kind === 'block').map((r) => r.block.id);
    assert.ok(ids.includes(p.id) && !ids.includes(c.id));
  });
});

describe('selection', () => {
  beforeEach(reset);
  it('setSingleSelection', () => {
    setSingleSelection('x');
    assert.equal(state.selectedId, 'x');
    assert.ok(state.selectedIds.has('x'));
  });
  it('toggleSelection add/remove + selectedId', () => {
    toggleSelection('a');
    toggleSelection('b');
    assert.ok(state.selectedIds.has('a') && state.selectedIds.has('b'));
    toggleSelection('b');
    assert.ok(!state.selectedIds.has('b'));
    assert.equal(state.selectedId, 'a');
  });
  it('rangeSelection theo flatBlockIds', () => {
    state.flatBlockIds = ['a', 'b', 'c', 'd'];
    setSingleSelection('b');
    rangeSelection('d');
    assert.deepEqual(getSelectedInOrder(), ['b', 'c', 'd']);
    assert.equal(state.selectedId, 'd');
  });
  it('clearSelection', () => {
    setSingleSelection('x');
    clearSelection();
    assert.equal(state.selectedId, null);
    assert.equal(state.selectedIds.size, 0);
  });
});
