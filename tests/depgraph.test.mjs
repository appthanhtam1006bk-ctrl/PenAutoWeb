// ============================================================
// Dependency graph — test (core/table/depgraph.js)
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DepGraph, getDepGraph, buildDepGraph,
  invalidateDependents, invalidateDependentsMulti,
} from '../src/core/table/depgraph.js';

const wb = (cells, namedRanges = {}) => ({
  sheets: [{ name: 'S', rows: 20, cols: 10, cells }],
  namedRanges,
});

describe('depgraph — build + cell deps', () => {
  it('chuỗi A1 → B1 → C1', () => {
    const g = new DepGraph();
    g.build(wb({ A1: 1, B1: '=A1+1', C1: '=B1+1' }));
    assert.equal(g.size, 2);
    assert.equal(g.hasFormula('S', 0, 1), true);
    const aff = g.getAffected('S', 0, 0);
    assert.ok(aff.includes('S!B1'));
    assert.ok(aff.includes('S!C1'));
  });

  it('nguồn không có phụ thuộc → rỗng', () => {
    const g = new DepGraph();
    g.build(wb({ A1: 1, B1: 2 }));
    assert.deepEqual(g.getAffected('S', 0, 0), []);
  });

  it('getAffectedMulti gộp nhiều nguồn', () => {
    const g = new DepGraph();
    g.build(wb({ A1: 1, B1: 2, C1: '=A1+B1', D1: '=C1*2' }));
    const aff = g.getAffectedMulti([{ sheet: 'S', row: 0, col: 0 }, { sheet: 'S', row: 0, col: 1 }]);
    assert.ok(aff.includes('S!C1'));
    assert.ok(aff.includes('S!D1'));
    // chuỗi string cũng chấp nhận
    const aff2 = g.getAffectedMulti(['S!A1']);
    assert.ok(aff2.includes('S!C1'));
  });

  it('phụ thuộc chéo sheet', () => {
    const g = new DepGraph();
    g.build({
      sheets: [
        { name: 'A', cells: { A1: 5 } },
        { name: 'B', cells: { A1: '=A!A1+1' } },
      ],
      namedRanges: {},
    });
    assert.ok(g.getAffected('A', 0, 0).includes('B!A1'));
  });
});

describe('depgraph — named range', () => {
  it('formula dùng named range → phụ thuộc mọi ô trong vùng', () => {
    const g = new DepGraph();
    g.build(wb({ D1: '=total' }, { total: { sheet: 'S', range: 'A1:A3' } }));
    assert.ok(g.getAffected('S', 0, 0).includes('S!D1'));
    assert.ok(g.getAffected('S', 2, 0).includes('S!D1'));
    assert.equal(g.getAffected('S', 5, 0).includes('S!D1'), false); // ngoài vùng
  });

  it('reindexNamedRanges cập nhật index cho formula thêm SAU đó', () => {
    const g = new DepGraph();
    const w = wb({}, { total: { sheet: 'S', range: 'A1:A3' } });
    g.build(w);
    w.namedRanges.total = { sheet: 'S', range: 'B1:B2' };
    g.reindexNamedRanges(w);
    g.updateCell(w, 'S', 0, 3, '=total'); // D1 (thêm sau reindex)
    assert.ok(g.getAffected('S', 0, 1).includes('S!D1'));      // B1 thuộc vùng mới
    assert.equal(g.getAffected('S', 0, 0).includes('S!D1'), false); // A1 ngoài vùng mới
  });
});

describe('depgraph — range-level (vùng ≥ threshold)', () => {
  it('vùng lớn 1000 ô → vẫn truy vết phụ thuộc', () => {
    const g = new DepGraph();
    g.build(wb({ B1: '=SUM(A1:A1000)' }));
    assert.ok(g.getAffected('S', 0, 0).includes('S!B1'));    // A1 trong vùng
    assert.ok(g.getAffected('S', 999, 0).includes('S!B1'));  // A1000 trong vùng
    assert.equal(g.getAffected('S', 1000, 0).includes('S!B1'), false);
  });
});

describe('depgraph — update / remove', () => {
  it('updateCell: formula → hằng số', () => {
    const w = wb({ A1: 1, B1: '=A1+1', C1: '=B1+1' });
    const g = new DepGraph();
    g.build(w);
    assert.equal(g.size, 2);
    g.updateCell(w, 'S', 0, 1, 5); // B1 giờ là số
    assert.equal(g.size, 1);
    assert.equal(g.hasFormula('S', 0, 1), false);
    assert.equal(g.getAffected('S', 0, 0).includes('S!B1'), false);
  });

  it('updateCell: hằng số → formula', () => {
    const w = wb({ A1: 1, B1: 2 });
    const g = new DepGraph();
    g.build(w);
    g.updateCell(w, 'S', 0, 1, '=A1*10');
    assert.equal(g.hasFormula('S', 0, 1), true);
    assert.ok(g.getAffected('S', 0, 0).includes('S!B1'));
  });

  it('removeCell', () => {
    const w = wb({ A1: 1, B1: '=A1+1' });
    const g = new DepGraph();
    g.build(w);
    assert.equal(g.size, 1);
    g.removeCell('S', 0, 1);
    assert.equal(g.size, 0);
    assert.equal(g.getAffected('S', 0, 0).length, 0);
  });

  it('clear reset toàn bộ', () => {
    const g = new DepGraph();
    g.build(wb({ A1: 1, B1: '=A1+1' }));
    g.clear();
    assert.equal(g.size, 0);
  });
});

describe('depgraph — invalidate cache', () => {
  it('invalidate xoá cache của ô bị ảnh hưởng', () => {
    const g = new DepGraph();
    g.build(wb({ A1: 1, B1: '=A1+1', C1: '=B1+1' }));
    const cache = new Map([['S!B1', 1], ['S!C1', 1], ['S!X9', 1]]);
    const n = g.invalidate(cache, 'S', 0, 0);
    assert.equal(n, 2);
    assert.equal(cache.has('S!X9'), true);
    assert.equal(cache.has('S!B1'), false);
  });

  it('invalidate cache không phải Map → 0', () => {
    const g = new DepGraph();
    assert.equal(g.invalidate(null, 'S', 0, 0), 0);
  });

  it('invalidateMulti', () => {
    const g = new DepGraph();
    g.build(wb({ A1: 1, B1: '=A1+1', C1: '=B1+1' }));
    const cache = new Map([['S!C1', 1]]);
    const n = g.invalidateMulti(cache, [{ sheet: 'S', row: 0, col: 1 }]);
    assert.equal(n, 1);
  });
});

describe('depgraph — singleton + convenience', () => {
  it('getDepGraph trả cùng instance cho cùng workbook', () => {
    const w = wb({ A1: 1 });
    assert.equal(getDepGraph(w), getDepGraph(w));
  });
  it('getDepGraph(null) → instance mới, không cache', () => {
    assert.notEqual(getDepGraph(null), getDepGraph(null));
  });
  it('buildDepGraph + invalidateDependents', () => {
    const w = wb({ A1: 1, B1: '=A1+1' });
    const g = buildDepGraph(w);
    assert.ok(g instanceof DepGraph);
    const cache = new Map([['S!B1', 1]]);
    assert.equal(invalidateDependents(w, cache, 'S', 0, 0), 1);
  });
  it('invalidateDependentsMulti', () => {
    const w = wb({ A1: 1, B1: '=A1+1', C1: '=B1+1' });
    buildDepGraph(w);
    const cache = new Map([['S!C1', 1]]);
    assert.equal(invalidateDependentsMulti(w, cache, [{ sheet: 'S', row: 0, col: 0 }]), 1);
  });
});
