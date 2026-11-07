// ============================================================
// P11 — Tables nối workbook / formula engine / depgraph:
// normalize idempotent, structured refs trong resolveCellValue,
// dep graph, SUBTOTAL (Total Row).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createWorkbook, createSheet, normalizeWorkbook } from '../src/core/table/workbook.js';
import { createTable, renameTable, resizeTable } from '../src/core/table/tables.js';
import { setCellAt } from '../src/core/table/sparse.js';
import { resolveCellValue, clearFormulaCache, ensureDepGraph } from '../src/core/table/lookup.js';

function wbTable() {
  const wb = createWorkbook();
  const s = wb.sheets[0];
  setCellAt(s.cells, 0, 0, 'Ten');
  setCellAt(s.cells, 0, 1, 'Tien');
  for (let r = 1; r <= 3; r++) {
    setCellAt(s.cells, r, 0, 'SP' + r);
    setCellAt(s.cells, r, 1, r * 10);
  }
  createTable(wb, 'Sheet1', { ref: 'A1:B4' });
  return wb;
}

// ============================================================
describe('Tables — normalizeWorkbook', () => {
  it('sheet cũ chưa có tables → []; idempotent', () => {
    const wb = createWorkbook();
    delete wb.sheets[0].tables;
    normalizeWorkbook(wb);
    assert.deepEqual(wb.sheets[0].tables, []);
    const before = JSON.stringify(wb);
    normalizeWorkbook(wb);
    assert.equal(JSON.stringify(wb), before);
  });

  it('table thiếu trường → bù mặc định; table hỏng → loại', () => {
    const wb = wbTable();
    const t = wb.sheets[0].tables[0];
    delete t.id; delete t.columns; delete t.style;
    wb.sheets[0].tables.push({ name: 'Hong', ref: 'khong-phai-vung' });
    wb.sheets[0].tables.push(null);
    normalizeWorkbook(wb);
    assert.equal(wb.sheets[0].tables.length, 1);
    const n = wb.sheets[0].tables[0];
    assert.ok(n.id);
    assert.equal(n.columns.length, 2);
    assert.equal(n.style, 'TableStyleMedium2');
    assert.equal(n.showRowStripes, true);
    const before = JSON.stringify(wb);
    normalizeWorkbook(wb);
    assert.equal(JSON.stringify(wb), before);
  });
});

// ============================================================
describe('Tables — structured refs trong resolveCellValue', () => {
  it('=SUM(Table1[Tien]) tính đúng', () => {
    const wb = wbTable();
    setCellAt(wb.sheets[0].cells, 0, 4, '=SUM(Table1[Tien])');
    assert.equal(resolveCellValue(wb, 'Sheet1', 0, 4), 60);
  });

  it('[@Tien] trong bảng → ô hàng hiện tại', () => {
    const wb = wbTable();
    resizeTable(wb, 'Sheet1', 'Table1', 'A1:C4');
    setCellAt(wb.sheets[0].cells, 2, 2, '=[@Tien]*2');
    assert.equal(resolveCellValue(wb, 'Sheet1', 2, 2), 40);
  });

  it('bảng bị xóa → #REF!', () => {
    const wb = wbTable();
    setCellAt(wb.sheets[0].cells, 0, 4, '=SUM(Table1[Tien])');
    wb.sheets[0].tables = [];
    assert.equal(resolveCellValue(wb, 'Sheet1', 0, 4), '#REF!');
  });

  it('đổi giá trị ô trong bảng + invalidate → công thức cập nhật', () => {
    const wb = wbTable();
    const s = wb.sheets[0];
    setCellAt(s.cells, 0, 4, '=SUM(Table1[Tien])');
    assert.equal(resolveCellValue(wb, 'Sheet1', 0, 4), 60);
    setCellAt(s.cells, 1, 1, 100);
    clearFormulaCache(wb);
    assert.equal(resolveCellValue(wb, 'Sheet1', 0, 4), 150);
  });

  it('bảng sheet khác → prefix sheet tự động', () => {
    const wb = wbTable();
    wb.sheets.push(createSheet('Kho'));
    setCellAt(wb.sheets[1].cells, 0, 0, 'SL');
    setCellAt(wb.sheets[1].cells, 1, 0, 7);
    setCellAt(wb.sheets[1].cells, 2, 0, 8);
    createTable(wb, 'Kho', { ref: 'A1:A3', name: 'TonKho' });
    setCellAt(wb.sheets[0].cells, 0, 4, '=SUM(TonKho[SL])');
    assert.equal(resolveCellValue(wb, 'Sheet1', 0, 4), 15);
  });
});

// ============================================================
describe('Tables — dep graph với structured refs', () => {
  it('ô công thức phụ thuộc ô trong cột bảng', () => {
    const wb = wbTable();
    setCellAt(wb.sheets[0].cells, 0, 4, '=SUM(Table1[Tien])');
    const g = ensureDepGraph(wb);
    const affected = g.getAffected('Sheet1', 1, 1);
    assert.ok(affected.includes('Sheet1!E1'), 'E1 phải bị ảnh hưởng khi B2 đổi: ' + JSON.stringify(affected));
  });

  it('đổi tên bảng → viết lại công thức, deps vẫn đúng', () => {
    const wb = wbTable();
    setCellAt(wb.sheets[0].cells, 0, 4, '=SUM(Table1[Tien])');
    renameTable(wb, 'Sheet1', 'Table1', 'DoanhThu');
    assert.equal(wb.sheets[0].cells.E1, '=SUM(DoanhThu[Tien])');
    const g = ensureDepGraph(wb);
    assert.ok(g.getAffected('Sheet1', 2, 1).includes('Sheet1!E1'));
    assert.equal(resolveCellValue(wb, 'Sheet1', 0, 4), 60);
  });
});

// ============================================================
describe('SUBTOTAL — Total Row', () => {
  it('SUBTOTAL(9,…) = SUM; 109 như 9', () => {
    const wb = wbTable();
    setCellAt(wb.sheets[0].cells, 4, 1, '=SUBTOTAL(9,B2:B4)');
    setCellAt(wb.sheets[0].cells, 5, 1, '=SUBTOTAL(109,B2:B4)');
    assert.equal(resolveCellValue(wb, 'Sheet1', 4, 1), 60);
    assert.equal(resolveCellValue(wb, 'Sheet1', 5, 1), 60);
  });

  it('SUBTOTAL với structured ref + Total Row thật', () => {
    const wb = wbTable();
    const t = wb.sheets[0].tables[0];
    t.totalsRowCount = 1;
    t.ref = 'A1:B5';
    t.columns[1].fn = 'sum';
    setCellAt(wb.sheets[0].cells, 4, 1, '=SUBTOTAL(109,Table1[Tien])');
    assert.equal(resolveCellValue(wb, 'Sheet1', 4, 1), 60);
  });

  it('các hàm khác: 1 avg · 2 count · 4 max · 5 min · 6 product', () => {
    const wb = wbTable();
    const s = wb.sheets[0];
    setCellAt(s.cells, 6, 0, '=SUBTOTAL(1,B2:B4)');
    setCellAt(s.cells, 6, 1, '=SUBTOTAL(2,B2:B4)');
    setCellAt(s.cells, 6, 2, '=SUBTOTAL(4,B2:B4)');
    setCellAt(s.cells, 6, 3, '=SUBTOTAL(5,B2:B4)');
    setCellAt(s.cells, 6, 4, '=SUBTOTAL(6,B2:B4)');
    assert.equal(resolveCellValue(wb, 'Sheet1', 6, 0), 20);
    assert.equal(resolveCellValue(wb, 'Sheet1', 6, 1), 3);
    assert.equal(resolveCellValue(wb, 'Sheet1', 6, 2), 30);
    assert.equal(resolveCellValue(wb, 'Sheet1', 6, 3), 10);
    assert.equal(resolveCellValue(wb, 'Sheet1', 6, 4), 6000);
  });

  it('7 stdev · 10 var (mẫu); mã hàm lạ → #VALUE!', () => {
    const wb = wbTable();
    const s = wb.sheets[0];
    setCellAt(s.cells, 7, 0, '=SUBTOTAL(7,B2:B4)');
    setCellAt(s.cells, 7, 1, '=SUBTOTAL(10,B2:B4)');
    setCellAt(s.cells, 7, 2, '=SUBTOTAL(99,B2:B4)');
    assert.equal(resolveCellValue(wb, 'Sheet1', 7, 0), 10);   // stdev(10,20,30)
    assert.equal(resolveCellValue(wb, 'Sheet1', 7, 1), 100);  // var mẫu
    assert.equal(resolveCellValue(wb, 'Sheet1', 7, 2), '#VALUE!');
  });

  it('lỗi trong vùng truyền ra ngoài', () => {
    const wb = wbTable();
    setCellAt(wb.sheets[0].cells, 1, 1, '=1/0');
    setCellAt(wb.sheets[0].cells, 8, 1, '=SUBTOTAL(9,B2:B4)');
    assert.equal(resolveCellValue(wb, 'Sheet1', 8, 1), '#DIV/0!');
  });
});