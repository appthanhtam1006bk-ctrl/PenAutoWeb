// ============================================================
// v3.109.0 — Thao tác dữ liệu GIỮA 2 SHEET trên workbook thật
//   · VLOOKUP/COUNTIF/SUM... với Sheet!A:B, $A:$B, A:A, 1:1
//   · tên sheet không phân biệt hoa thường (lookupSheet/findSheet)
//   · dependency + cache invalidation chéo sheet (kể cả tên sai hoa thường)
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createWorkbook, addSheet, getActiveSheet, findSheet
} from '../src/core/table/workbook.js';
import {
  resolveCellValue, setCellAndInvalidate, clearFormulaCache, rebuildDepGraph
} from '../src/core/table/lookup.js';

/** Workbook: Sheet1 là bảng tra + DanhMuc là bảng nguồn. */
function makeBook() {
  const wb = createWorkbook();
  const s1 = getActiveSheet(wb);
  const s2 = addSheet(wb, 'DanhMuc');
  const put = (sheet, r, c, v) => setCellAndInvalidate(wb, sheet, r, c, v);
  put(s1.name, 0, 0, 'Ma');
  put(s1.name, 1, 0, 'A01');
  put(s1.name, 2, 0, 'A02');
  put(s2.name, 0, 0, 'Ma');
  put(s2.name, 0, 1, 'Ten');
  put(s2.name, 0, 2, 'Gia');
  put(s2.name, 1, 0, 'A01');
  put(s2.name, 1, 1, 'Ao thun');
  put(s2.name, 1, 2, 100);
  put(s2.name, 2, 0, 'A02');
  put(s2.name, 2, 1, 'Quan');
  put(s2.name, 2, 2, 200);
  return { wb, s1, s2 };
}

const val = (wb, s, r, c) => resolveCellValue(wb, s.name, r, c);

describe('2 sheet — VLOOKUP toàn cột kiểu thực tế', () => {
  it('VLOOKUP(A2, Sheet2!A:B, 2, 0)', () => {
    const { wb, s1 } = makeBook();
    setCellAndInvalidate(wb, s1.name, 1, 1, '=VLOOKUP(A2,DanhMuc!A:B,2,0)');
    assert.equal(val(wb, s1, 1, 1), 'Ao thun');
    setCellAndInvalidate(wb, s1.name, 2, 1, '=VLOOKUP(A3,DanhMuc!$A:$B,2,0)');
    assert.equal(val(wb, s1, 2, 1), 'Quan');
  });

  it('tên sheet sai hoa thường (danhmuc! / DANHMUC!)', () => {
    const { wb, s1 } = makeBook();
    setCellAndInvalidate(wb, s1.name, 1, 1, '=VLOOKUP(A2,danhmuc!A:B,2,0)');
    assert.equal(val(wb, s1, 1, 1), 'Ao thun');
    setCellAndInvalidate(wb, s1.name, 2, 1, '=VLOOKUP(A3,DANHMUC!A:B,2,0)');
    assert.equal(val(wb, s1, 2, 1), 'Quan');
  });

  it('COUNTIF / SUM / INDEX-MATCH chéo sheet theo toàn cột', () => {
    const { wb, s1 } = makeBook();
    setCellAndInvalidate(wb, s1.name, 1, 1, '=COUNTIF(DanhMuc!A:A,A2)');
    assert.equal(val(wb, s1, 1, 1), 1);
    setCellAndInvalidate(wb, s1.name, 2, 1, '=SUM(DanhMuc!C:C)');
    assert.equal(val(wb, s1, 2, 1), 300);
    setCellAndInvalidate(wb, s1.name, 3, 1,
      '=INDEX(DanhMuc!C:C,MATCH(A3,DanhMuc!A:A,0))');
    assert.equal(val(wb, s1, 3, 1), 200);
  });
});

describe('2 sheet — cập nhật dữ liệu nguồn thì bảng tra tính lại', () => {
  it('VLOOKUP thấy giá trị mới sau khi sửa ô ở sheet khác', () => {
    const { wb, s1 } = makeBook();
    setCellAndInvalidate(wb, s1.name, 1, 1, '=VLOOKUP(A2,DanhMuc!A:B,2,0)');
    assert.equal(val(wb, s1, 1, 1), 'Ao thun');
    setCellAndInvalidate(wb, 'DanhMuc', 1, 1, 'Ao the thao');
    assert.equal(val(wb, s1, 1, 1), 'Ao the thao');
  });

  it('dependency chéo sheet ghi bằng tên sai hoa thường vẫn invalidate', () => {
    const { wb, s1 } = makeBook();
    setCellAndInvalidate(wb, s1.name, 1, 1, '=danhmuc!C2');
    assert.equal(val(wb, s1, 1, 1), 100);
    setCellAndInvalidate(wb, 'DanhMuc', 1, 2, 555);
    assert.equal(val(wb, s1, 1, 1), 555);
  });

  it('SUM(DanhMuc!C:C) cập nhật khi thêm số vào cột C', () => {
    const { wb, s1 } = makeBook();
    setCellAndInvalidate(wb, s1.name, 1, 1, '=SUM(DanhMuc!C:C)');
    assert.equal(val(wb, s1, 1, 1), 300);
    setCellAndInvalidate(wb, 'DanhMuc', 3, 2, 1000);
    assert.equal(val(wb, s1, 1, 1), 1300);
    setCellAndInvalidate(wb, 'danhmuc', 1, 2, 0); // tên sai hoa thường
    assert.equal(val(wb, s1, 1, 1), 1200);
  });

  it('depgraph có dependent chéo sheet (dạng tên chuẩn)', () => {
    const { wb, s1 } = makeBook();
    setCellAndInvalidate(wb, s1.name, 1, 1, '=VLOOKUP(A2,danhmuc!A:B,2,0)');
    setCellAndInvalidate(wb, s1.name, 2, 1, '=SUM(DanhMuc!C:C)');
    const dg = rebuildDepGraph(wb);
    const inAB = dg.getAffected('DanhMuc', 0, 0); // A1 ∈ A:B
    assert.ok(inAB.includes(s1.name + '!B2'), 'VLOOKUP toàn cột phải phụ thuộc A1');
    const inC = dg.getAffected('DanhMuc', 1, 2); // C2
    assert.ok(inC.includes(s1.name + '!B3'), 'SUM toàn cột phải phụ thuộc C2');
  });

  it('clearFormulaCache không làm sai kết quả chéo sheet', () => {
    const { wb, s1 } = makeBook();
    setCellAndInvalidate(wb, s1.name, 1, 1, '=VLOOKUP(A2,DanhMuc!A:B,2,0)');
    assert.equal(val(wb, s1, 1, 1), 'Ao thun');
    clearFormulaCache(wb);
    assert.equal(val(wb, s1, 1, 1), 'Ao thun');
  });
});

describe('2 sheet — tên sheet không phân biệt hoa thường', () => {
  it('findSheet("danhmuc") trả đúng sheet', () => {
    const { wb, s2 } = makeBook();
    assert.equal(findSheet(wb, 'danhmuc'), s2);
    assert.equal(findSheet(wb, 'DANHMUC'), s2);
  });

  it('addSheet từ chối tên trùng khác hoa thường (Excel không cho)', () => {
    const { wb } = makeBook();
    assert.throws(() => addSheet(wb, 'danhmuc'), /đã tồn tại/i);
  });

  it('resolveCellValue nhận tên sheet sai hoa thường', () => {
    const { wb } = makeBook();
    assert.equal(resolveCellValue(wb, 'danhmuc', 1, 1), 'Ao thun');
  });
});
