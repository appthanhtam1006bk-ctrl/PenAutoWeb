// ============================================================
// Tham chiếu ĐA SHEET — hồi quy v3.104.0
//   · Sheet2!A1            (tên sheet thường)
//   · S2!A1                (tên sheet trùng dạng địa chỉ ô → trước đây #PARSE!)
//   · 'Bán hàng'!A1        (tên sheet có khoảng dấu cách/nháy đơn)
//   · Sheet2!A1:A2         (vế phải kế thừa sheet — trước đây #REF!)
//   · Sheet1:Sheet3!A1:A2  (tham chiếu 3-D — trước đây #VALUE!)
//   · extractDependencies + depgraph + resolveCellValue (đường UI thật)
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FERR, evaluateFormula, extractDependencies, parseFormula,
  renameSheetRefs, sheetTokenText
} from '../src/core/table/formula.js';
import { resolveCellValue, clearFormulaCache } from '../src/core/table/lookup.js';
import { DepGraph, sheetBlockNames } from '../src/core/table/depgraph.js';
import { renameSheet } from '../src/core/table/workbook.js';

// ─── ctx có metadata thứ tự sheet (giống ctx thật ở lookup.js) ───
const SHEET_ORDER = ['Sheet1', 'Sheet2', 'Sheet3', 'S2', 'Bán hàng', 'Xo$ng'];

/** @param {Record<string, any[][]>} data */
function makeCtx(data, order = SHEET_ORDER) {
  const canon = (nm) => order.find(n => n.toLowerCase() === String(nm).toLowerCase()) || nm;
  return {
    currentSheet: 'Sheet1',
    getCell: (r, c, sheet) => {
      const g = data[sheet ? canon(sheet) : 'Sheet1'];
      if (!g) return FERR.REF;
      const v = g[r] ? g[r][c] : undefined;
      return v == null ? '' : v;
    },
    getNamedRange: () => undefined,
    getSheetNames: () => order.slice(),
    // ⭐ v3.109.0 — biên cho A:A / 1:1 (giống ctx thật ở lookup.js)
    getSheetBounds: (sheet) => {
      const g = data[sheet ? canon(sheet) : 'Sheet1'];
      if (!g) return { rows: 0, cols: 0 };
      return {
        rows: g.length,
        cols: g.reduce((n, row) => Math.max(n, row.length), 1)
      };
    }
  };
}

const DATA = {
  Sheet1: [[5], [7]],
  Sheet2: [[100], [200]],
  Sheet3: [[1000]],
  S2: [[7]],
  'Bán hàng': [[42], [8]]
};
const CTX = () => makeCtx(DATA);
const ev = (expr, ctx = CTX()) => evaluateFormula(expr, ctx);

describe('đa sheet — tokenizer/parser', () => {
  it('Sheet2!A1 và phép toán quanh nó', () => {
    assert.equal(ev('=Sheet2!A1'.slice(1), CTX()), 100);
    assert.equal(ev('Sheet2!A1*2', CTX()), 200);
    assert.equal(ev('Sheet1!A1+Sheet2!A1', CTX()), 105);
  });

  it('tên sheet trùng dạng địa chỉ ô (S2!A1) — hồi quy #PARSE! trailing token', () => {
    assert.equal(ev('S2!A1', CTX()), 7);
    assert.equal(ev('SUM(S2!A1)', CTX()), 7);
  });

  it('tên sheet bọc nháy đơn, có khoảng dấu cách và ký tự đặc biệt', () => {
    assert.equal(ev("'Bán hàng'!A1", CTX()), 42);
    assert.equal(ev("SUM('Bán hàng'!A1:A2)", CTX()), 50);
  });

  it("nháy đơn lồng trong tên sheet ('' = một dấu nháy)", () => {
    const ctx = makeCtx({ "O'Brien": [[9]] }, ["Sheet1", "O'Brien"]);
    assert.equal(evaluateFormula("'O''Brien'!A1", ctx), 9);
  });

  it('địa chỉ tuyệt đối qua sheet: Sheet2!$A$1', () => {
    assert.equal(ev('Sheet2!$A$1', CTX()), 100);
    const ast = parseFormula('Sheet2!$A$1');
    assert.equal(ast.type, 'ref');
    assert.equal(ast.sheet, 'Sheet2');
    assert.equal(ast.absCol, true);
    assert.equal(ast.absRow, true);
  });

  it('không có nháy đơn trong chuỗi "..." bị ảnh hưởng', () => {
    assert.equal(ev('"a\'b"', CTX()), "a'b");
  });

  it('sheet không tồn tại → #REF!', () => {
    assert.equal(ev('Missing!A1', CTX()), FERR.REF);
  });
});

describe('đa sheet — vùng kế thừa sheet (Sheet2!A1:A2)', () => {
  it('vế phải không lặp lại tên sheet — hồi quy #REF!', () => {
    assert.equal(ev('SUM(Sheet2!A1:A2)', CTX()), 300);
    assert.equal(ev('COUNT(Sheet2!A1:A2)', CTX()), 2);
    assert.equal(ev('MAX(Sheet2!A1:A2)', CTX()), 200);
  });

  it('viết đầy đủ hai vế cho cùng kết quả', () => {
    assert.equal(ev('SUM(Sheet2!A1:Sheet2!A2)', CTX()), 300);
  });

  it('VLOOKUP qua sheet khác dùng sheet của vế trái', () => {
    const data = {
      ...DATA,
      Lookup: [['a', 1], ['b', 2]]
    };
    const ctx = makeCtx(data);
    ctx.getSheetNames = () => [...SHEET_ORDER, 'Lookup'];
    assert.equal(evaluateFormula('VLOOKUP("b",Lookup!A1:B2,2,FALSE)', ctx), 2);
  });
});

describe('đa sheet — tham chiếu 3-D (Sheet1:Sheet3!A1)', () => {
  it('SUM trên khối sheet, cộng dồn mọi sheet gian hai biên', () => {
    assert.equal(ev('SUM(Sheet1:Sheet3!A1)', CTX()), 1105);
    assert.equal(ev('SUM(Sheet3:Sheet1!A1)', CTX()), 1105, 'thứ tự biên đảo vẫn đúng');
    assert.equal(ev('COUNT(Sheet1:Sheet3!A1)', CTX()), 3);
  });

  it('khối 3-D kèm vùng: SUM(Sheet1:Sheet3!A1:A2)', () => {
    assert.equal(ev('SUM(Sheet1:Sheet3!A1:A2)', CTX()), 1312);
  });

  it('dùng như MỘT giá trị → ô tương ứng trên sheet cuối khối (Excel)', () => {
    assert.equal(ev('Sheet1:Sheet3!A1+0', CTX()), 1000);
    assert.equal(ev('Sheet1:Sheet2!A1&""', CTX()), '100');
  });

  it('hai vế khác sheet cũng là khối 3-D: SUM(Sheet1!A1:Sheet3!A1)', () => {
    assert.equal(ev('SUM(Sheet1!A1:Sheet3!A1)', CTX()), 1105);
  });

  it('ctx không có getSheetNames (caller cũ) → không nổ, trả #REF!', () => {
    const ctx = makeCtx(DATA);
    delete ctx.getSheetNames;
    assert.equal(evaluateFormula('SUM(Sheet1:Sheet3!A1)', ctx), FERR.REF);
  });

  it('sheet biên không tồn tại → #REF!', () => {
    assert.equal(ev('SUM(Sheet9:Sheet3!A1)', CTX()), FERR.REF);
  });
});

describe('đa sheet — extractDependencies', () => {
  it('cell có sheet → sheet đúng, không suy từ sheet hiện tại', () => {
    const d = extractDependencies('Sheet2!A1+1');
    assert.equal(d.cells.length, 1);
    assert.equal(d.cells[0].sheet, 'Sheet2');
    assert.equal(d.cells[0].addr, 'A1');
  });

  it('vùng kế thừa sheet (Sheet2!A1:A2) → range mang Sheet2', () => {
    const d = extractDependencies('SUM(Sheet2!A1:A2)');
    assert.equal(d.ranges.length, 1);
    assert.equal(d.ranges[0].sheet, 'Sheet2');
    assert.equal(d.ranges[0].ref, 'A1:A2');
    assert.equal(d.threeD.length, 0);
  });

  it('S2!A1 (tên dạng địa chỉ) vẫn là cell ref, không lẫn với A1', () => {
    const d = extractDependencies('S2!A1+A1');
    assert.deepEqual(d.cells.map((c) => `${c.sheet || ''}!${c.addr}`).sort(), ['!A1', 'S2!A1']);
  });

  it('3-D → threeD[], không sinh range sai sheet', () => {
    const d = extractDependencies('SUM(Sheet1:Sheet3!A1:A2)');
    assert.equal(d.ranges.length, 0);
    assert.equal(d.threeD.length, 1);
    assert.equal(d.threeD[0].fromSheet, 'Sheet1');
    assert.equal(d.threeD[0].toSheet, 'Sheet3');
    assert.deepEqual(
      [d.threeD[0].r1, d.threeD[0].c1, d.threeD[0].r2, d.threeD[0].c2], [0, 0, 1, 0]);
  });

  it('3-D viết hai vế (Sheet1!A1:Sheet3!A1) → threeD', () => {
    const d = extractDependencies('SUM(Sheet1!A1:Sheet3!A1)');
    assert.equal(d.threeD.length, 1);
    assert.equal(d.threeD[0].fromSheet, 'Sheet1');
    assert.equal(d.threeD[0].toSheet, 'Sheet3');
  });
});

describe('đa sheet — depgraph nở khối 3-D theo thứ tự sheet', () => {
  const wb3 = () => ({
    namedRanges: {},
    sheets: [
      { name: 'Jan', cells: { A1: 1 } },
      { name: 'Feb', cells: { A1: 2 } },
      { name: 'Mar', cells: { A1: 3 } },
      { name: 'Apr', cells: { A1: 4 } },
      { name: 'Total', cells: { B1: '=SUM(Jan:Mar!A1)' } }
    ]
  });

  it('sheetBlockNames trả đúng khối (kể cả đảo biên)', () => {
    assert.deepEqual(sheetBlockNames(wb3(), 'Jan', 'Mar'), ['Jan', 'Feb', 'Mar']);
    assert.deepEqual(sheetBlockNames(wb3(), 'Mar', 'Jan'), ['Jan', 'Feb', 'Mar']);
    assert.deepEqual(sheetBlockNames(wb3(), 'Jan', 'Missing'), []);
  });

  it('sửa ô trên sheet giữa khối → formula 3-D bị ảnh hưởng', () => {
    const g = new DepGraph();
    g.build(wb3());
    const aff = g.getAffected('Feb', 0, 0);
    assert.ok(aff.includes('Total!B1'), 'Feb!A1 phải là dependency của Total!B1');
    assert.ok(g.getAffected('Jan', 0, 0).includes('Total!B1'));
    assert.ok(g.getAffected('Mar', 0, 0).includes('Total!B1'));
    assert.deepEqual(g.getAffected('Apr', 0, 0), [], 'Apr nằm ngoài khối Jan:Mar');
  });
});

describe('đa sheet — đường UI thật (resolveCellValue + workbook)', () => {
  it('công thức chéo sheet tính đúng qua lookup', () => {
    const wb = {
      activeSheet: 'Sheet1',
      namedRanges: {},
      sheets: [
        { name: 'Sheet1', rows: 8, cols: 6, cells: { A1: 5, B1: '=Sheet2!A1*2', C1: "=SUM('Kho'!A1:A2)" } },
        { name: 'Sheet2', rows: 8, cols: 6, cells: { A1: 100 } },
        { name: 'Kho', rows: 8, cols: 6, cells: { A1: 10, A2: 20 } }
      ]
    };
    clearFormulaCache(wb);
    assert.equal(resolveCellValue(wb, 'Sheet1', 0, 1), 200);
    assert.equal(resolveCellValue(wb, 'Sheet1', 0, 2), 30);
  });

  it('3-D qua lookup: SUM(Sheet1:Sheet2!A1)', () => {
    const wb = {
      activeSheet: 'Sheet1',
      namedRanges: {},
      sheets: [
        { name: 'Sheet1', rows: 8, cols: 6, cells: { A1: 5, D1: '=SUM(Sheet1:Sheet3!A1)' } },
        { name: 'Sheet2', rows: 8, cols: 6, cells: { A1: 6 } },
        { name: 'Sheet3', rows: 8, cols: 6, cells: { A1: 7 } }
      ]
    };
    clearFormulaCache(wb);
    assert.equal(resolveCellValue(wb, 'Sheet1', 0, 3), 18);
  });

  it('sheet tên dạng địa chỉ (S2) vẫn resolve đúng qua lookup', () => {
    const wb = {
      activeSheet: 'Main',
      namedRanges: {},
      sheets: [
        { name: 'Main', rows: 8, cols: 6, cells: { A1: '=S2!B2+1' } },
        { name: 'S2', rows: 8, cols: 6, cells: { B2: 41 } }
      ]
    };
    clearFormulaCache(wb);
    assert.equal(resolveCellValue(wb, 'Main', 0, 0), 42);
  });
});

describe('đa sheet — đổi tên sheet phải cập nhật công thức (v3.104.0)', () => {
  it('sheetTokenText: bọc nháy đơn khi tên không phải định danh', () => {
    assert.equal(sheetTokenText('Feb'), 'Feb');
    assert.equal(sheetTokenText('Bán hàng'), "'Bán hàng'");
    assert.equal(sheetTokenText("It's"), "'It''s'");
  });

  it('ref thường: Sheet2!A1, $A$1, S2!A1 và khớp không phân biệt hoa/thường', () => {
    assert.equal(renameSheetRefs('=Sheet2!A1+1', 'Sheet2', 'Feb'), '=Feb!A1+1');
    assert.equal(renameSheetRefs('=Sheet2!$A$1', 'Sheet2', 'Tháng 2'), "='Tháng 2'!$A$1");
    assert.equal(renameSheetRefs('=S2!A1*2', 'S2', 'Feb'), '=Feb!A1*2');
    assert.equal(renameSheetRefs('=sheet2!A1', 'Sheet2', 'Feb'), '=Feb!A1');
  });

  it('tên đã bọc nháy → bỏ nháy khi tên mới là định danh (và ngược lại)', () => {
    assert.equal(renameSheetRefs("=SUM('Bán hàng'!A1:A2)", 'Bán hàng', 'Sales'), '=SUM(Sales!A1:A2)');
    assert.equal(renameSheetRefs('=SUM(Sales!A1:A2)', 'Sales', 'Bán hàng'), "=SUM('Bán hàng'!A1:A2)");
    assert.equal(
      renameSheetRefs("=COUNTA('Xo$ng'!A1:'Xo$ng'!B2)", 'Xo$ng', 'Két thúc'),
      "=COUNTA('Két thúc'!A1:'Két thúc'!B2)"
    );
  });

  it('khối 3-D: sửa cả hai biên Sheet1:Sheet3!A1', () => {
    assert.equal(renameSheetRefs('=SUM(Sheet1:Sheet3!A1)', 'Sheet1', 'Jan'), '=SUM(Jan:Sheet3!A1)');
    assert.equal(renameSheetRefs('=SUM(Sheet1:Sheet3!A1)', 'Sheet3', 'Tháng 3'), "=SUM(Sheet1:'Tháng 3'!A1)");
    // tên mới dạng định danh thì KHÔNG cần bọc nháy (Th3 vẫn là tên sheet hợp lệ)
    assert.equal(renameSheetRefs('=SUM(Sheet1:Sheet3!A1)', 'Sheet3', 'Th3'), '=SUM(Sheet1:Th3!A1)');
    assert.equal(renameSheetRefs('=SUM(Sheet1!A1:Sheet3!A1)', 'Sheet3', 'T3'), '=SUM(Sheet1!A1:T3!A1)');
  });

  it('KHÔNG đụng chuỗi "…", tên hàm, ô cùng tên hay sheet khác', () => {
    assert.equal(renameSheetRefs('=IF(A1="Sheet2",1,Sheet2!B1)', 'Sheet2', 'Feb'), '=IF(A1="Sheet2",1,Feb!B1)');
    assert.equal(renameSheetRefs("=CONCAT(\"Sheet2\",\"!\")", 'Sheet2', 'Feb'), "=CONCAT(\"Sheet2\",\"!\")");
    assert.equal(renameSheetRefs('=Sheet2x!A1', 'Sheet2', 'Feb'), '=Sheet2x!A1');
    assert.equal(renameSheetRefs('=Sheet3!A1', 'Sheet2', 'Feb'), '=Sheet3!A1');
    assert.equal(renameSheetRefs('=A1:B2', 'Sheet1', 'Feb'), '=A1:B2');
    assert.equal(renameSheetRefs('=Sheet2!A1', 'Sheet2', 'Sheet2'), '=Sheet2!A1');
    assert.equal(renameSheetRefs('5', 'Sheet2', 'Feb'), '5');
    assert.equal(renameSheetRefs('=SUM(', 'Sheet2', 'Feb'), '=SUM(');
  });

  it('workbook.renameSheet: mọi công thức chéo sheet theo tên mới, tính lại đúng', () => {
    const wb = {
      activeSheet: 'Sheet1',
      namedRanges: { Vung: { sheet: 'Sheet2', range: 'A1:B2' } },
      sheets: [
        { name: 'Sheet1', rows: 8, cols: 6, cells: { A1: 5, B1: '=Sheet2!A1*2', C1: '=SUM(Sheet1:Sheet2!A1)' } },
        { name: 'Sheet2', rows: 8, cols: 6, cells: { A1: 10 } },
        { name: 'Sheet3', rows: 8, cols: 6, cells: { A1: '=SUM(Sheet2!A1:A2)+Sheet2!B1' } }
      ]
    };
    renameSheet(wb, 'Sheet2', 'Bán hàng');
    assert.equal(wb.sheets[1].name, 'Bán hàng');
    assert.equal(wb.sheets[0].cells.B1, "='Bán hàng'!A1*2");
    assert.equal(wb.sheets[0].cells.C1, '=SUM(Sheet1:\'Bán hàng\'!A1)');
    assert.equal(wb.sheets[2].cells.A1, "=SUM('Bán hàng'!A1:A2)+'Bán hàng'!B1");
    assert.equal(wb.namedRanges.Vung.sheet, 'Bán hàng');
    clearFormulaCache(wb);
    wb.sheets[1].cells.B1 = 1;
    assert.equal(resolveCellValue(wb, 'Sheet1', 0, 1), 20);
    assert.equal(resolveCellValue(wb, 'Sheet1', 0, 2), 15);
    assert.equal(resolveCellValue(wb, 'Sheet3', 0, 0), 11);
  });

  it('parser chấp nhận ngay công thức vừa đổi tên (không #PARSE!)', () => {
    const expr = renameSheetRefs('=SUM(Sheet1:Sheet2!A1:A2)', 'Sheet2', 'Tháng 2');
    assert.equal(expr, "=SUM(Sheet1:'Tháng 2'!A1:A2)");
    assert.ok(parseFormula(expr.slice(1)));
    const ctx = makeCtx({ Sheet1: [[5]], 'Tháng 2': [[7]] }, ['Sheet1', 'Tháng 2']);
    assert.equal(ev(expr.slice(1), ctx), 12);
  });
});

// ============================================================
// v3.109.0 — TOÀN CỘT / TOÀN HÀNG + tên sheet không phân biệt hoa thường
// ============================================================
const WIDE = {
  Sheet1: [[5, 'x'], [7, 'y']],
  Sheet2: [[100, 10], [200, 20]],
  Sheet3: [[1000]],
  S2: [[7]],
  'Bán hàng': [[42], [8]],
  Lookup: [['a', 1], ['b', 2]]
};

describe('đa sheet — tham chiếu toàn cột (Sheet2!A:B)', () => {
  const ctx = () => makeCtx(WIDE, [...SHEET_ORDER, 'Lookup']);

  it('SUM/COUNT/MAX trên toàn cột', () => {
    assert.equal(ev('SUM(Sheet2!A:A)', ctx()), 300);
    assert.equal(ev('SUM(Sheet2!A:B)', ctx()), 330);
    assert.equal(ev('COUNT(Sheet2!B:B)', ctx()), 2);
    assert.equal(ev('MAX(Sheet2!A:A)', ctx()), 200);
  });

  it('dạng tuyệt đối $A:$B và tên sheet nháy đơn', () => {
    assert.equal(ev('SUM(Sheet2!$A:$B)', ctx()), 330);
    assert.equal(ev("SUM('Bán hàng'!$A:$A)", ctx()), 50);
  });

  it('toàn cột trên sheet hiện tại (A:A)', () => {
    assert.equal(ev('SUM(A:A)', ctx()), 12);
  });

  it('VLOOKUP dùng toàn cột — kiểu công thức phổ biến giữa 2 bảng', () => {
    assert.equal(ev('VLOOKUP("b",Lookup!A:B,2,FALSE)', ctx()), 2);
    assert.equal(ev('VLOOKUP("a",Lookup!A:B,2,0)', ctx()), 1);
  });

  it('COUNTIF/SUMIF/INDEX-MATCH theo toàn cột', () => {
    assert.equal(ev('COUNTIF(Sheet2!A:A,200)', ctx()), 1);
    assert.equal(ev('SUMIF(Sheet2!A:A,100,Sheet2!B:B)', ctx()), 10);
    assert.equal(ev('INDEX(Sheet2!B:B,MATCH(200,Sheet2!A:A,0))', ctx()), 20);
  });

  it('tên sheet khác hoa thường vẫn phân giải (Excel không phân biệt)', () => {
    assert.equal(ev('SUM(sheet2!A:A)', ctx()), 300);
    assert.equal(ev('VLOOKUP("b",lookup!A:B,2,0)', ctx()), 2);
  });

  it('endpoint khác loại (A1:B) → #VALUE!, không nổ', () => {
    assert.equal(ev('SUM(Sheet2!A1:B)', ctx()), FERR.VALUE);
  });
});

describe('đa sheet — tham chiếu toàn hàng (1:1 / Sheet2!1:3)', () => {
  const ctx = () => makeCtx(WIDE, [...SHEET_ORDER, 'Lookup']);

  it('toàn hàng trên sheet hiện tại và sheet khác', () => {
    assert.equal(ev('SUM(1:1)', ctx()), 5);
    assert.equal(ev('SUM(Sheet2!1:1)', ctx()), 110);
    assert.equal(ev('SUM(Sheet2!1:2)', ctx()), 330);
    assert.equal(ev('SUM(Sheet2!$1:$1)', ctx()), 110);
  });
});

describe('đa sheet — dependency toàn cột/toàn hàng', () => {
  it('extractDependencies trả range biên tối đa cho A:B', () => {
    const deps = extractDependencies('SUM(Sheet2!A:B)');
    const r = deps.ranges.find(x => x.sheet === 'Sheet2');
    assert.ok(r);
    assert.equal(r.r1, 0);
    assert.equal(r.c1, 0);
    assert.equal(r.c2, 1);
    assert.ok(r.r2 >= 1000000, 'toàn cột phải phủ hết hàng dữ liệu');
    assert.equal(deps.named.length, 0, 'A:B không được hiểu thành named range');
  });

  it('extractDependencies trả range biên tối đa cho 1:1', () => {
    const deps = extractDependencies('SUM(Sheet2!1:3)');
    const r = deps.ranges.find(x => x.sheet === 'Sheet2');
    assert.ok(r);
    assert.equal(r.r1, 0);
    assert.equal(r.r2, 2);
    assert.ok(r.c2 >= 16000, 'toàn hàng phải phủ hết cột dữ liệu');
    assert.equal(deps.named.length, 0);
  });
});
