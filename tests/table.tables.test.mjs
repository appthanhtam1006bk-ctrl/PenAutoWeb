// ============================================================
// P11 — Excel Tables (ListObject): model + structured references
// (src/core/table/tables.js).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  TABLE_STYLES, tableStyle, tableParts, tableColumnIndex, findTableAt, tableByName,
  tableAutoFilterRange, isValidTableName, nextTableName,
  createTable, removeTable, renameTable, resizeTable, syncTableColumnNames,
  shiftTablesForSheet, bakeTableFormats,
  expandStructuredRefs, rewriteTableNameInFormula, tableHeaderText
} from '../src/core/table/tables.js';
import { createWorkbook, createSheet } from '../src/core/table/workbook.js';
import { setCellAt } from '../src/core/table/sparse.js';

function wbWithTable(opts = {}) {
  const wb = createWorkbook();
  const s = wb.sheets[0];
  setCellAt(s.cells, 0, 0, 'Ten');
  setCellAt(s.cells, 0, 1, 'Doanh thu');
  setCellAt(s.cells, 0, 2, 'Ghi chu');
  for (let r = 1; r <= 5; r++) {
    setCellAt(s.cells, r, 0, 'SP' + r);
    setCellAt(s.cells, r, 1, r * 10);
  }
  const t = createTable(wb, 'Sheet1', { ref: 'A1:C6', ...opts });
  return { wb, s, t };
}

// ============================================================
describe('Tables — tạo / validation', () => {
  it('createTable: tên tự động Table1, cột lấy từ header', () => {
    const { wb, t } = wbWithTable();
    assert.equal(t.name, 'Table1');
    assert.equal(t.ref, 'A1:C6');
    assert.equal(t.headerRowCount, 1);
    assert.deepEqual(t.columns.map((c) => c.name), ['Ten', 'Doanh thu', 'Ghi chu']);
    assert.equal(t.style, 'TableStyleMedium2');
    assert.equal(t.showRowStripes, true);
    assert.equal(t.showFilterButton, true);
    assert.equal(nextTableName(wb), 'Table2');
  });

  it('header rỗng → ColumnN; trùng tên → thêm số', () => {
    const wb = createWorkbook();
    const s = wb.sheets[0];
    setCellAt(s.cells, 0, 0, 'A');
    setCellAt(s.cells, 0, 1, 'A');
    const t = createTable(wb, 'Sheet1', { ref: 'A1:C3' });
    assert.deepEqual(t.columns.map((c) => c.name), ['A', 'A2', 'Column3']);
  });

  it('hasHeader:false → Column1..N, headerRowCount 0', () => {
    const wb = createWorkbook();
    const t = createTable(wb, 'Sheet1', { ref: 'A1:B3', hasHeader: false });
    assert.equal(t.headerRowCount, 0);
    assert.deepEqual(t.columns.map((c) => c.name), ['Column1', 'Column2']);
  });

  it('chồng lấn bảng khác → throw', () => {
    const { wb } = wbWithTable();
    assert.throws(() => createTable(wb, 'Sheet1', { ref: 'B2:D8' }), /chồng lấn/);
  });

  it('thiếu hàng dữ liệu → throw', () => {
    const wb = createWorkbook();
    assert.throws(() => createTable(wb, 'Sheet1', { ref: 'A1:C1' }), /một hàng dữ liệu/);
  });

  it('tên bảng: cấm trùng (không phân biệt hoa thường), khoảng trắng, giống địa chỉ ô', () => {
    const { wb } = wbWithTable();
    assert.equal(isValidTableName('table1', wb), false);
    assert.equal(isValidTableName('Table 2', wb), false);
    assert.equal(isValidTableName('A1', wb), false);
    assert.equal(isValidTableName('R1C1', wb), false);
    assert.equal(isValidTableName('Bang_ban.hang', wb), true);
    assert.throws(() => createTable(wb, 'Sheet1', { ref: 'E1:F3', name: 'TABLE1' }), /không hợp lệ/);
  });

  it('bảng thứ hai trên sheet khác vẫn phải tên duy nhất toàn workbook', () => {
    const { wb } = wbWithTable();
    wb.sheets.push(createSheet('Kho'));
    assert.throws(() => createTable(wb, 'Kho', { ref: 'A1:B2', name: 'Table1' }), /không hợp lệ/);
    const t2 = createTable(wb, 'Kho', { ref: 'A1:B2' });
    assert.equal(t2.name, 'Table2');
  });
});

// ============================================================
describe('Tables — parts / tra cứu', () => {
  it('tableParts: header/body/totals', () => {
    const { t } = wbWithTable({ totalsRowCount: 1 });
    const p = tableParts(t);
    assert.deepEqual(p.header, { r1: 0, r2: 0, c1: 0, c2: 2 });
    assert.deepEqual(p.body, { r1: 1, r2: 4, c1: 0, c2: 2 });
    assert.deepEqual(p.totals, { r1: 5, r2: 5, c1: 0, c2: 2 });
  });

  it('tableAutoFilterRange không gồm hàng Total', () => {
    const { t } = wbWithTable({ totalsRowCount: 1 });
    assert.deepEqual(tableAutoFilterRange(t), { r1: 0, r2: 4, c1: 0, c2: 2 });
  });

  it('tableColumnIndex không phân biệt hoa thường', () => {
    const { t } = wbWithTable();
    assert.equal(tableColumnIndex(t, 'doanh THU'), 1);
    assert.equal(tableColumnIndex(t, 'khong co'), -1);
  });

  it('findTableAt / tableByName', () => {
    const { wb, s, t } = wbWithTable();
    assert.equal(findTableAt(s, 2, 1), t);
    assert.equal(findTableAt(s, 9, 9), null);
    assert.equal(tableByName(wb, 'TABLE1').table, t);
    assert.equal(tableByName(wb, 'Nope'), null);
  });

  it('tableHeaderText đọc giá trị ô header', () => {
    const { s, t } = wbWithTable();
    assert.equal(tableHeaderText(s, t, 1), 'Doanh thu');
  });

  it('style catalog: id OOXML + fallback', () => {
    assert.ok(TABLE_STYLES.every((x) => /^TableStyle(Light|Medium|Dark)\d+$/.test(x.id)));
    assert.equal(tableStyle('TableStyleMedium2').head.bg, '#4472c4');
    assert.equal(tableStyle('khong-co').id, 'TableStyleMedium2');
  });
});

// ============================================================
describe('Tables — sửa / xóa / resize', () => {
  it('removeTable theo tên hoặc id', () => {
    const { wb, t } = wbWithTable();
    assert.equal(removeTable(wb, 'Sheet1', 'table1'), true);
    assert.equal(wb.sheets[0].tables.length, 0);
    assert.equal(removeTable(wb, 'Sheet1', t.id), false);
  });

  it('renameTable đổi tên + viết lại công thức structured ref', () => {
    const { wb, s } = wbWithTable();
    setCellAt(s.cells, 8, 0, '=SUM(Table1[Doanh thu])');
    setCellAt(s.cells, 8, 1, '="Table1[Doanh thu]"');
    renameTable(wb, 'Sheet1', 'Table1', 'BanHang');
    assert.equal(s.cells.A9, '=SUM(BanHang[Doanh thu])');
    assert.equal(s.cells.B9, '="Table1[Doanh thu]"'); // trong chuỗi giữ nguyên
    assert.throws(() => renameTable(wb, 'Sheet1', 'BanHang', 'A1'), /không hợp lệ/);
  });

  it('resizeTable: rộng ra thêm Column mới, hẹp lại cắt cột', () => {
    const { wb, t } = wbWithTable();
    resizeTable(wb, 'Sheet1', t.id, 'A1:E8');
    assert.equal(t.ref, 'A1:E8');
    assert.deepEqual(t.columns.map((c) => c.name), ['Ten', 'Doanh thu', 'Ghi chu', 'Column4', 'Column5']);
    resizeTable(wb, 'Sheet1', t.id, 'B2:C6');
    assert.equal(t.ref, 'B2:C6');
    assert.equal(t.columns.length, 2);
  });

  it('syncTableColumnNames đọc lại header sau khi sửa ô', () => {
    const { s, t } = wbWithTable();
    setCellAt(s.cells, 0, 1, 'So tien');
    syncTableColumnNames(s, t);
    assert.deepEqual(t.columns.map((c) => c.name), ['Ten', 'So tien', 'Ghi chu']);
  });
});

// ============================================================
describe('Tables — shift khi thêm/xóa hàng·cột', () => {
  it('chèn hàng trước bảng → dời cả bảng', () => {
    const { s, t } = wbWithTable();
    shiftTablesForSheet(s, 'row', 0, 2);
    assert.equal(t.ref, 'A3:C8');
  });

  it('chèn hàng trong body → bảng nở', () => {
    const { s, t } = wbWithTable();
    shiftTablesForSheet(s, 'row', 3, 1);
    assert.equal(t.ref, 'A1:C7');
  });

  it('xóa hết hàng dữ liệu → gỡ bảng', () => {
    const { s } = wbWithTable();
    shiftTablesForSheet(s, 'row', 1, -5);
    assert.equal(s.tables.length, 0);
  });

  it('chèn cột trong bảng → thêm cột mới đúng vị trí', () => {
    const { s, t } = wbWithTable();
    shiftTablesForSheet(s, 'col', 1, 1);
    assert.equal(t.ref, 'A1:D6');
    assert.equal(t.columns.length, 4);
    assert.equal(t.columns[0].name, 'Ten');
    assert.equal(t.columns[2].name, 'Doanh thu');
  });

  it('xóa cột trong bảng → cắt cột', () => {
    const { s, t } = wbWithTable();
    shiftTablesForSheet(s, 'col', 1, -1);
    assert.equal(t.ref, 'A1:B6');
    assert.deepEqual(t.columns.map((c) => c.name), ['Ten', 'Ghi chu']);
  });

  it('xóa toàn bộ cột của bảng → gỡ bảng', () => {
    const { s } = wbWithTable();
    shiftTablesForSheet(s, 'col', 0, -3);
    assert.equal(s.tables.length, 0);
  });
});

// ============================================================
describe('Tables — structured references', () => {
  it('Table1[Col] → vùng body của cột', () => {
    const { wb } = wbWithTable();
    assert.equal(expandStructuredRefs('=SUM(Table1[Doanh thu])', wb, 'Sheet1', 'E1'), '=SUM(B2:B6)');
  });

  it('bare Table1 → toàn bộ body', () => {
    const { wb } = wbWithTable();
    assert.equal(expandStructuredRefs('=SUM(Table1)', wb, 'Sheet1', 'E1'), '=SUM(A2:C6)');
  });

  it('[#All] / [#Headers] / [#Data] / [#Totals]', () => {
    const { wb } = wbWithTable({ totalsRowCount: 1 });
    assert.equal(expandStructuredRefs('=Table1[#All]', wb, 'Sheet1', 'E1'), '=A1:C6');
    assert.equal(expandStructuredRefs('=Table1[#Headers]', wb, 'Sheet1', 'E1'), '=A1:C1');
    assert.equal(expandStructuredRefs('=Table1[#Data]', wb, 'Sheet1', 'E1'), '=A2:C5');
    assert.equal(expandStructuredRefs('=Table1[#Totals]', wb, 'Sheet1', 'E1'), '=A6:C6');
  });

  it('[[#Headers],[Col]] → ô header của cột', () => {
    const { wb } = wbWithTable();
    assert.equal(expandStructuredRefs('=Table1[[#Headers],[Doanh thu]]', wb, 'Sheet1', 'E1'), '=B1');
  });

  it('[@Col] trong bảng → ô hàng hiện tại', () => {
    const { wb } = wbWithTable();
    assert.equal(expandStructuredRefs('=[@Doanh thu]*2', wb, 'Sheet1', 'C3'), '=B3*2');
    assert.equal(expandStructuredRefs('=Table1[@Doanh thu]', wb, 'Sheet1', 'C3'), '=B3');
    assert.equal(expandStructuredRefs('=Table1[[#This Row],[Doanh thu]]', wb, 'Sheet1', 'C3'), '=B3');
  });

  it('@ ngoài bảng → #VALUE!', () => {
    const { wb } = wbWithTable();
    assert.equal(expandStructuredRefs('=[@Doanh thu]', wb, 'Sheet1', 'Z9'), '=#VALUE!');
    assert.equal(expandStructuredRefs('=Table1[@Doanh thu]', wb, 'Sheet1', 'Z9'), '=#VALUE!');
  });

  it('span [[A]:[B]]', () => {
    const { wb } = wbWithTable();
    assert.equal(expandStructuredRefs('=SUM(Table1[[Ten]:[Doanh thu]])', wb, 'Sheet1', 'E1'), '=SUM(A2:B6)');
  });

  it('bảng khác sheet → thêm tiền tố sheet (bọc nháy khi cần)', () => {
    const { wb } = wbWithTable();
    wb.sheets.push(createSheet('Bán hàng'));
    createTable(wb, 'Bán hàng', { ref: 'A1:B3', name: 'Kho' });
    const t2 = tableByName(wb, 'Kho').table;
    // cột không có tên "Cot" → #REF!
    assert.equal(expandStructuredRefs('=SUM(Kho[Cot])', wb, 'Sheet1', 'E1'), '=SUM(#REF!)');
    t2.columns[0].name = 'Cot';
    assert.equal(expandStructuredRefs('=SUM(Kho[Cot])', wb, 'Sheet1', 'E1'), "=SUM('Bán hàng'!A2:A3)");
  });

  it('bảng/cột không tồn tại → #REF!', () => {
    const { wb } = wbWithTable();
    assert.equal(expandStructuredRefs('=SUM(KhongTen[Col])', wb, 'Sheet1', 'E1'), '=SUM(#REF!)');
    assert.equal(expandStructuredRefs('=SUM(Table1[KhongCo])', wb, 'Sheet1', 'E1'), '=SUM(#REF!)');
    assert.equal(expandStructuredRefs('=Table1[#Totals]', wb, 'Sheet1', 'E1'), '=#REF!');
  });

  it('không đụng chuỗi trong nháy kép; hàm trùng tên bảng không bị nở', () => {
    const { wb } = wbWithTable();
    assert.equal(expandStructuredRefs('="Table1[Doanh thu]"', wb, 'Sheet1', 'E1'), '="Table1[Doanh thu]"');
    assert.equal(expandStructuredRefs('=Table1(1)', wb, 'Sheet1', 'E1'), '=Table1(1)');
  });

  it('workbook chưa có bảng → giữ nguyên', () => {
    const wb = createWorkbook();
    assert.equal(expandStructuredRefs('=SUM(A1:A2)', wb, 'Sheet1', 'B1'), '=SUM(A1:A2)');
  });

  it('array literal [1,2;3,4] không bị coi là structured ref', () => {
    const { wb } = wbWithTable();
    assert.equal(expandStructuredRefs('=SUM([1,2;3,4])', wb, 'Sheet1', 'E1'), '=SUM([1,2;3,4])');
    const wb2 = createWorkbook();
    assert.equal(expandStructuredRefs('=SUM([1,2])', wb2, 'Sheet1', 'E1'), '=SUM([1,2])');
    assert.equal(expandStructuredRefs('=[@Cot]', wb2, 'Sheet1', 'E1'), '=#VALUE!');
    assert.equal(expandStructuredRefs('=BangDaXoa[Cot]', wb2, 'Sheet1', 'E1'), "=#REF!");
  });

  it('nhiều ref trong một công thức', () => {
    const { wb } = wbWithTable();
    assert.equal(
      expandStructuredRefs('=SUM(Table1[Doanh thu])/COUNT(Table1[Ten])', wb, 'Sheet1', 'E1'),
      '=SUM(B2:B6)/COUNT(A2:A6)'
    );
  });

  it('tên cột chứa ký tự đặc biệt escape bằng nháy đơn', () => {
    const { wb, t } = wbWithTable();
    t.columns[1].name = 'Doanh#thu';
    assert.equal(expandStructuredRefs("=SUM(Table1[Doanh'#thu])", wb, 'Sheet1', 'E1'), '=SUM(B2:B6)');
  });
});

// ============================================================
describe('Tables — Convert to Range (bake formats)', () => {
  it('bakeTableFormats nướng header + banding vào formats', () => {
    const { s, t } = wbWithTable();
    bakeTableFormats(s, t);
    assert.equal(s.formats.A1.bg, '#4472c4');
    assert.equal(s.formats.A1.color, '#ffffff');
    assert.equal(s.formats.A1.bold, true);
    assert.equal(s.formats.A2?.bg, undefined);       // hàng chẵn không band
    assert.equal(s.formats.A3.bg, '#d9e2f3');      // hàng lẻ band
  });

  it('showFirstColumn → cột đầu đậm + màu riêng', () => {
    const { s, t } = wbWithTable({ showFirstColumn: true });
    bakeTableFormats(s, t);
    assert.equal(s.formats.A3.bold, true);
    assert.equal(s.formats.A3.bg, '#cfd5ea');
  });
});

// ============================================================
describe('Tables — rewriteTableNameInFormula', () => {
  it('đổi tên ngoài chuỗi, giữ hàm cùng tên', () => {
    assert.equal(rewriteTableNameInFormula('=SUM(T1[A])+T1', 'T1', 'T2'), '=SUM(T2[A])+T2');
    assert.equal(rewriteTableNameInFormula('="T1"', 'T1', 'T2'), '="T1"');
    assert.equal(rewriteTableNameInFormula('=T1(1)', 'T1', 'T2'), '=T1(1)');
  });
});

// ============================================================
describe('Tables — expandStructuredRefs onlyTable (Convert to Range)', () => {
  function wbTwoTables() {
    const { wb, s, t } = wbWithTable();
    const s2 = createSheet('Kho');
    wb.sheets.push(s2);
    setCellAt(s2.cells, 0, 0, 'Ma');
    setCellAt(s2.cells, 0, 1, 'SL');
    setCellAt(s2.cells, 1, 0, 'X');
    setCellAt(s2.cells, 1, 1, 7);
    const t2 = createTable(wb, 'Kho', { ref: 'A1:B2', name: 'Table2' });
    return { wb, s, t, s2, t2 };
  }

  it('chỉ nở bảng đích, giữ tham chiếu bảng khác', () => {
    const { wb, t } = wbTwoTables();
    assert.equal(
      expandStructuredRefs('=SUM(Table1[Doanh thu])+SUM(Table2[SL])', wb, 'Sheet1', 'E1', t),
      '=SUM(B2:B6)+SUM(Table2[SL])'
    );
  });

  it('bare name + span cũng chỉ nở bảng đích', () => {
    const { wb, t } = wbTwoTables();
    assert.equal(expandStructuredRefs('=SUM(Table1)+SUM(Table2)', wb, 'Sheet1', 'E1', t), '=SUM(A2:C6)+SUM(Table2)');
    assert.equal(
      expandStructuredRefs('=SUM(Table1[[Ten]:[Doanh thu]])', wb, 'Sheet1', 'E1', t),
      '=SUM(A2:B6)'
    );
  });

  it('implicit [@Col] trong bảng đích nở, ngoài bảng đích giữ nguyên', () => {
    const { wb, t, s2 } = wbTwoTables();
    assert.equal(expandStructuredRefs('=[@Doanh thu]*2', wb, 'Sheet1', 'B3', t), '=B3*2');
    // Ô thuộc Table2 (Kho!B2) — implicit của Table2 không bị nở bởi onlyTable=Table1
    assert.equal(expandStructuredRefs('=[@SL]*2', wb, 'Kho', 'B2', t), '=[@SL]*2');
    assert.ok(s2.tables.length === 1);
  });

  it('không có onlyTable → nở cả hai bảng (hành vi cũ)', () => {
    const { wb } = wbTwoTables();
    assert.equal(
      expandStructuredRefs('=SUM(Table1[Doanh thu])+SUM(Table2[SL])', wb, 'Sheet1', 'E1'),
      "=SUM(B2:B6)+SUM(Kho!B2)"
    );
  });
});