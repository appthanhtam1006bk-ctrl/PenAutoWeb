// ============================================================
// Formula engine — test (core/table/formula.js)
// evaluateFormula(expr, ctx) với ctx: { getCell(r,c,sheet), getNamedRange, currentRow, currentCol }
// Cú pháp: KHÔNG có '=' đầu; mảng hằng dùng [..] và ';' phân hàng; lỗi sinh từ phép toán.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FERR, evaluateFormula, parseFormula, listFunctions,
  extractDependencies, isErrTolerant, isError, isFormula, isErr,
  clearFormulaAstCache, getFormulaCacheSize,
} from '../src/core/table/formula.js';
import { resolveCellValue } from '../src/core/table/lookup.js';

// ─── ctx builder ───
function makeCtx(o = {}) {
  const grid = o.grid || [];
  return {
    currentSheet: o.sheet || 'S',
    currentRow: o.currentRow,
    currentCol: o.currentCol,
    getCell: (r, c, sheet) => {
      const g = (sheet && o.sheets && o.sheets[sheet]) ? o.sheets[sheet] : grid;
      const row = g[r];
      const v = row ? row[c] : undefined;
      return v == null ? '' : v;
    },
    getNamedRange: (name) => (o.named ? o.named[name] : undefined),
  };
}
const ev = (expr, ctx = makeCtx()) => evaluateFormula(expr, ctx);

// Dữ liệu mẫu: A1="A" B1=10 C1=1 | A2="B" B2=20 C2=2 | A3="C" B3=30 C3=3
const DATA = { grid: [['A', 10, 1], ['B', 20, 2], ['C', 30, 3]] };
const D = () => makeCtx(DATA);

// ============================================================
describe('Helpers — FERR / isError / isFormula / isErr', () => {
  it('hằng FERR', () => {
    assert.equal(FERR.DIV, '#DIV/0!');
    assert.equal(FERR.NA, '#N/A');
  });
  it('isFormula chỉ khi bắt đầu "=" và dài > 1', () => {
    assert.equal(isFormula('=SUM(1)'), true);
    assert.equal(isFormula('SUM(1)'), false);
    assert.equal(isFormula('='), false);
    assert.equal(isFormula(5), false);
  });
  it('isError / isErr nhận chuỗi mã lỗi', () => {
    assert.equal(isError('#REF!'), true);
    assert.equal(isErr('#N/A'), true);
    assert.equal(isError('abc'), false);
  });
});

// ============================================================
describe('Literal · toán tử · độ ưu tiên', () => {
  it('số / chuỗi / bool', () => {
    assert.equal(ev('42'), 42);
    assert.equal(ev('3.5'), 3.5);
    assert.equal(ev('"hi"'), 'hi');
    assert.equal(ev('TRUE'), true);
    assert.equal(ev('FALSE'), false);
  });
  it('số học + ưu tiên', () => {
    assert.equal(ev('1+2*3'), 7);
    assert.equal(ev('(1+2)*3'), 9);
    assert.equal(ev('10-2-3'), 5);
    assert.equal(ev('2^3'), 8);
    assert.equal(ev('10%3'), 1);
    assert.equal(ev('-3+5'), 2);
  });
  it('so sánh + logic', () => {
    assert.equal(ev('1=1'), true);
    assert.equal(ev('"A"="a"'), true); // không phân biệt hoa/thường
    assert.equal(ev('2<>3'), true);
    assert.equal(ev('2>3'), false);
    assert.equal(ev('1&&0'), false);
    assert.equal(ev('1||0'), true);
  });
  it('nối chuỗi &', () => {
    assert.equal(ev('"a"&1&TRUE'), 'a1TRUE');
  });
  it('chia 0 → #DIV/0!', () => {
    assert.equal(ev('1/0'), FERR.DIV);
    assert.equal(ev('1%0'), FERR.DIV);
  });
});

// ============================================================
describe('Tham chiếu ô · vùng · sheet · named range', () => {
  it('ô + tuyệt đối', () => {
    assert.equal(ev('B1', D()), 10);
    assert.equal(ev('$B$2', D()), 20);
  });
  it('vùng qua SUM', () => {
    assert.equal(ev('SUM(B1:B3)', D()), 60);
  });
  it('sheet ref', () => {
    const ctx = makeCtx({ grid: [[0]], sheets: { Other: [[7, 8]] } });
    assert.equal(ev('Other!B1', ctx), 8);
  });
  it('named range', () => {
    const ctx = makeCtx({ named: { myr: [[1, 2], [3, 4]] } });
    assert.equal(ev('SUM(myr)', ctx), 10);
    assert.equal(ev('INDEX(myr,2,2)', ctx), 4);
  });
  it('named range không tồn tại → #NAME?', () => {
    assert.equal(ev('nosuch', D()), FERR.NAME);
  });
});

// ============================================================
describe('Toán — SUM/AVERAGE/MIN/MAX/COUNT.../làm tròn', () => {
  it('SUM/AVERAGE/MIN/MAX/COUNT', () => {
    assert.equal(ev('SUM(1,2,3)'), 6);
    assert.equal(ev('AVERAGE(2,4,6)'), 4);
    assert.equal(ev('MIN(5,2,9)'), 2);
    assert.equal(ev('MAX(5,2,9)'), 9);
    assert.equal(ev('COUNT(1,"x",3)'), 2);
    assert.equal(ev('COUNTA(1,"x","")'), 2);
    assert.equal(ev('COUNTBLANK([1,"",2])'), 1);
  });
  it('AVERAGE rỗng → #DIV/0!; MIN/MAX rỗng → 0', () => {
    assert.equal(ev('AVERAGE("x")'), FERR.DIV);
    assert.equal(ev('MIN("x")'), 0);
    assert.equal(ev('MAX(TRUE,FALSE)'), 0); // boolean không tính là số
  });
  it('SUM bỏ qua chuỗi, lan truyền lỗi', () => {
    assert.equal(ev('SUM(1,"x",2)'), 3);
    assert.equal(ev('SUM(1,1/0)'), FERR.DIV);
  });
  it('ABS/SQRT/POWER/MOD/INT', () => {
    assert.equal(ev('ABS(-5)'), 5);
    assert.equal(ev('SQRT(9)'), 3);
    assert.equal(ev('SQRT(-1)'), FERR.NUM);
    assert.equal(ev('POWER(2,10)'), 1024);
    assert.equal(ev('MOD(10,3)'), 1);
    assert.equal(ev('INT(3.9)'), 3);
  });
  it('ROUND/ROUNDUP/ROUNDDOWN/GCD/LCM/MEDIAN/MODE', () => {
    assert.equal(ev('ROUND(3.14159,2)'), 3.14);
    assert.equal(ev('ROUNDUP(3.1,0)'), 4);
    assert.equal(ev('ROUNDDOWN(3.9,0)'), 3);
    assert.equal(ev('GCD(12,18)'), 6);
    assert.equal(ev('LCM(4,6)'), 12);
    assert.equal(ev('MEDIAN(1,3,2)'), 2);
    assert.equal(ev('MEDIAN(1,2,3,4)'), 2.5);
    assert.equal(ev('MEDIAN(B1:B3)', D()), 20); // hồi quy dangling-else (range)
    assert.equal(ev('MODE(1,2,2,3)'), 2);
    assert.equal(ev('MODE(1,2,3)'), FERR.NA);
  });
  it('SUMPRODUCT', () => {
    assert.equal(ev('SUMPRODUCT([1,2;3,4],[1,0;0,1])'), 5);
  });
  it('PI / RAND', () => {
    assert.ok(Math.abs(ev('PI()') - Math.PI) < 1e-12);
    const r = ev('RAND()');
    assert.ok(r >= 0 && r < 1);
  });
});

// ============================================================
describe('Chuỗi — LEN/UPPER/LEFT/MID/.../REGEX/TEXT', () => {
  it('cơ bản', () => {
    assert.equal(ev('LEN("hello")'), 5);
    assert.equal(ev('UPPER("ab")'), 'AB');
    assert.equal(ev('LOWER("AB")'), 'ab');
    assert.equal(ev('TRIM("  a   b  ")'), 'a b');
    assert.equal(ev('LEFT("hello",2)'), 'he');
    assert.equal(ev('RIGHT("hello",2)'), 'lo');
    assert.equal(ev('MID("hello",2,3)'), 'ell');
    assert.equal(ev('CONCAT("a",1,TRUE)'), 'a1TRUE');
  });
  it('FIND/SEARCH/SUBSTITUTE/REPLACE', () => {
    assert.equal(ev('FIND("l","hello")'), 3);
    assert.equal(ev('SEARCH("L","hello")'), 3); // không phân biệt hoa/thường
    assert.equal(ev('FIND("z","hello")'), FERR.VALUE);
    assert.equal(ev('SUBSTITUTE("a-b-c","-","+")'), 'a+b+c');
    assert.equal(ev('REPLACE("hello",2,3,"X")'), 'hXo');
  });
  it('VALUE/CHAR/CODE/TEXT', () => {
    assert.equal(ev('VALUE("12.5")'), 12.5);
    assert.equal(ev('VALUE("abc")'), FERR.VALUE);
    assert.equal(ev('CHAR(65)'), 'A');
    assert.equal(ev('CODE("A")'), 65);
    assert.equal(ev('TEXT(3.14159,"0.00")'), '3.14');
    assert.equal(ev('TEXT(3.6,"0")'), '4');
  });
  it('TEXTJOIN', () => {
    assert.equal(ev('TEXTJOIN("-",TRUE,"a","","b")'), 'a-b');
    assert.equal(ev('TEXTJOIN("-",FALSE,"a","","b")'), 'a--b');
  });
  it('REGEXMATCH/REGEXEXTRACT/REGEXREPLACE', () => {
    assert.equal(ev('REGEXMATCH("abc123","\\d+")'), true);
    assert.equal(ev('REGEXEXTRACT("abc123","(\\d+)")'), '123');
    assert.equal(ev('REGEXREPLACE("a1b2","\\d","#")'), 'a#b#');
  });
});

// ============================================================
describe('Logic — IF/AND/OR/NOT/IFERROR/IS*', () => {
  it('IF/IFS', () => {
    assert.equal(ev('IF(TRUE,1,2)'), 1);
    assert.equal(ev('IF(FALSE,1,2)'), 2);
    assert.equal(ev('IF(1,"y")'), 'y');
    assert.equal(ev('IFS(FALSE,1,TRUE,2)'), 2);
    assert.equal(ev('IFS(FALSE,1)'), FERR.NA);
  });
  it('AND/OR/NOT/XOR', () => {
    assert.equal(ev('AND(TRUE,1)'), true);
    assert.equal(ev('AND(TRUE,0)'), false);
    assert.equal(ev('OR(FALSE,0,2)'), true);
    assert.equal(ev('OR(FALSE,0)'), false);
    assert.equal(ev('NOT(FALSE)'), true);
    assert.equal(ev('XOR(TRUE,TRUE,FALSE)'), false);
    assert.equal(ev('XOR(TRUE,FALSE)'), true);
  });
  it('IFERROR/IFNA', () => {
    assert.equal(ev('IFERROR(1/0,"x")'), 'x');
    assert.equal(ev('IFERROR(5,"x")'), 5);
    assert.equal(ev('IFNA(NA(),"x")'), 'x');
    assert.equal(ev('IFNA(1,"x")'), 1);
  });
  it('IS* + NA', () => {
    assert.equal(ev('ISBLANK("")'), true);
    assert.equal(ev('ISNUMBER(5)'), true);
    assert.equal(ev('ISTEXT("a")'), true);
    assert.equal(ev('ISLOGICAL(TRUE)'), true);
    assert.equal(ev('ISERROR(1/0)'), true);
    assert.equal(ev('ISERR(NA())'), false);
    assert.equal(ev('ISNA(NA())'), true);
  });
});

// ============================================================
describe('Tra cứu — VLOOKUP/HLOOKUP/INDEX/MATCH/ROW/COLUMN', () => {
  it('VLOOKUP chính xác + tương đối', () => {
    assert.equal(ev('VLOOKUP("B",A1:C3,2,FALSE)', D()), 20);
    assert.equal(ev('VLOOKUP("B",A1:C3,3)', D()), 2); // approx
    assert.equal(ev('VLOOKUP("Z",A1:C3,2,FALSE)', D()), FERR.NA);
    assert.equal(ev('VLOOKUP("B",A1:C3,9,FALSE)', D()), FERR.REF);
  });
  it('HLOOKUP', () => {
    const ctx = makeCtx({ grid: [['k1', 'k2', 'k3'], [1, 2, 3]] });
    assert.equal(ev('HLOOKUP("k2",A1:C2,2,FALSE)', ctx), 2);
    assert.equal(ev('HLOOKUP("zz",A1:C2,2,FALSE)', ctx), FERR.NA);
  });
  it('INDEX/MATCH', () => {
    assert.equal(ev('INDEX(A1:C3,2,2)', D()), 20);
    assert.equal(ev('INDEX(A1:C3,9,1)', D()), FERR.REF);
    assert.equal(ev('MATCH("B",A1:A3,0)', D()), 2);
    assert.equal(ev('MATCH("zz",A1:A3,0)', D()), FERR.NA);
    assert.equal(ev('MATCH(22,B1:B3,1)', D()), 2); // approx ≤
  });
  it('ROWS/COLS/ROW/COLUMN', () => {
    assert.equal(ev('ROWS(A1:B3)', D()), 3);
    assert.equal(ev('COLS(A1:B3)', D()), 2);
    assert.equal(ev('ROW(A5:A5)', D()), 5);       // cần range (ref đơn → #VALUE!)
    assert.equal(ev('COLUMN(C1:C1)', D()), 3);
    assert.equal(ev('ROW(A5)', D()), FERR.VALUE);
    assert.equal(ev('ROW()', makeCtx({ currentRow: 9 })), 10);
    assert.equal(ev('COLUMN()', makeCtx({ currentCol: 2 })), 3);
  });
});

// ============================================================
describe('Tổng hợp có điều kiện — COUNTIF(S)/SUMIF/AVERAGEIF', () => {
  it('COUNTIF/SUMIF/AVERAGEIF', () => {
    assert.equal(ev('COUNTIF(B1:B3,">15")', D()), 2);
    assert.equal(ev('COUNTIF(A1:A3,"B")', D()), 1);
    assert.equal(ev('SUMIF(A1:A3,"B",B1:B3)', D()), 20);
    assert.equal(ev('AVERAGEIF(B1:B3,">15")', D()), 25);
  });
  it('COUNTIFS', () => {
    assert.equal(ev('COUNTIFS(A1:A3,"B",B1:B3,">15")', D()), 1);
    assert.equal(ev('COUNTIFS(A1:A3,"B",B1:B3,">99")', D()), 0);
  });
});

// ============================================================
describe('Mảng — SEQUENCE/TRANSPOSE/FLATTEN/UNIQUE/SORT/FILTER/ARRAY_CONSTRAIN', () => {
  it('SEQUENCE', () => {
    assert.equal(ev('ROWS(SEQUENCE(2,3))'), 2);
    assert.equal(ev('COLS(SEQUENCE(2,3))'), 3);
    assert.equal(ev('SUM(SEQUENCE(2,3))'), 21); // 1..6
  });
  it('TRANSPOSE', () => {
    assert.equal(ev('INDEX(TRANSPOSE([1,2;3,4]),1,2)'), 3);
  });
  it('FLATTEN', () => {
    assert.equal(ev('ROWS(FLATTEN([1,2;3,4]))'), 4);
    assert.equal(ev('SUM(FLATTEN([1,2;3,4]))'), 10);
  });
  it('UNIQUE', () => {
    assert.equal(ev('ROWS(UNIQUE([1;1;2;3;3]))'), 3);
  });
  it('SORT', () => {
    assert.equal(ev('INDEX(SORT([3;1;2]),1,1)'), 1);
    assert.equal(ev('INDEX(SORT([3;1;2],"desc"),1,1)'), 3);
  });
  it('FILTER', () => {
    assert.equal(ev('ROWS(FILTER(A1:B3,C1:C3,">",1))', D()), 2);
    assert.equal(ev('INDEX(FILTER(A1:B3,C1:C3,">",1),1,1)', D()), 'B');
  });
  it('ARRAY_CONSTRAIN', () => {
    assert.equal(ev('ROWS(ARRAY_CONSTRAIN(A1:C3,2,2))', D()), 2);
    assert.equal(ev('COLS(ARRAY_CONSTRAIN(A1:C3,2,2))', D()), 2);
  });
});

// ============================================================
describe('Ngày — TODAY/NOW/YEAR/MONTH/DAY', () => {
  it('YEAR/MONTH/DAY', () => {
    assert.equal(ev('YEAR("2023-05-15")'), 2023);
    assert.equal(ev('MONTH("2023-05-15")'), 5);
    assert.equal(ev('DAY("2023-05-15")'), 15);
  });
  it('TODAY (yyyy-mm-dd) / NOW (ISO)', () => {
    assert.match(ev('TODAY()'), /^\d{4}-\d{2}-\d{2}$/);
    assert.match(ev('NOW()'), /^\d{4}-\d{2}-\d{2}T/);
  });
});

// ============================================================
describe('Lỗi · parse · cache · introspection', () => {
  it('hàm lạ → #NAME?', () => {
    assert.equal(ev('NOPE(1)'), FERR.NAME);
  });
  it('cú pháp sai → chuỗi bắt đầu #PARSE!', () => {
    assert.ok(String(ev('1 +')).startsWith('#PARSE!'));
    assert.ok(String(ev('SUM(')).startsWith('#PARSE!'));
  });
  it('parseFormula trả AST', () => {
    assert.equal(parseFormula('A1').type, 'ref');
    const c = parseFormula('SUM(1,2)');
    assert.equal(c.type, 'call');
    assert.equal(c.name, 'SUM');
    assert.equal(c.args.length, 2);
  });
  it('parseCached cache + clear', () => {
    clearFormulaAstCache();
    assert.equal(getFormulaCacheSize(), 0);
    ev('1+1');
    assert.ok(getFormulaCacheSize() >= 1);
    clearFormulaAstCache();
    assert.equal(getFormulaCacheSize(), 0);
  });
  it('listFunctions ≥ 80 + có hàm chính', () => {
    const f = listFunctions();
    assert.ok(f.length >= 80);
    for (const n of ['SUM', 'VLOOKUP', 'FILTER', 'TEXTJOIN', 'SEQUENCE']) assert.ok(f.includes(n), n);
  });
  it('extractDependencies', () => {
    const d = extractDependencies('SUM(A1,B2:C3,myrange)+D4');
    assert.deepEqual(d.calls, ['SUM']);
    assert.equal(d.ranges.length, 1);
    assert.equal(d.ranges[0].ref, 'B2:C3');
    assert.ok(d.named.some((x) => x.name === 'myrange'));
    const cellAddrs = d.cells.map((c) => c.addr);
    assert.ok(cellAddrs.includes('A1'));
    assert.ok(cellAddrs.includes('D4'));
  });
  it('extractDependencies expr rỗng/sai → rỗng', () => {
    const empty = { cells: [], ranges: [], named: [], calls: [], threeD: [] };
    assert.deepEqual(extractDependencies(''), empty);
    assert.deepEqual(extractDependencies('1 +'), empty);
  });
  it('isErrTolerant', () => {
    assert.equal(isErrTolerant('iferror'), true);
    assert.equal(isErrTolerant('sum'), false);
  });
});

describe('hằng số lỗi — hồi quy FERR.CYCLE', () => {
  it('FERR.CIRCULAR tồn tại (không còn FERR.CYCLE undefined)', () => {
    assert.equal(FERR.CIRCULAR, '#CIRCULAR!');
    assert.equal(FERR.CYCLE, undefined);
  });
  it('tham chiếu vòng → trả FERR.CIRCULAR (không phải undefined)', () => {
    const wb = { activeSheet: 'S', sheets: [{ name: 'S', cells: { A1: '=A1' }, rows: 4, cols: 4 }] };
    assert.equal(resolveCellValue(wb, 'S', 0, 0), FERR.CIRCULAR);
  });
});

// ============================================================
describe('Formula — error literal (v3.106)', () => {
  const ctx = { currentSheet: 'S', getCell: () => 5 };
  it('=#REF! và các lỗi khác parse thành giá trị lỗi', () => {
    assert.equal(evaluateFormula('#REF!', ctx), '#REF!');
    assert.equal(evaluateFormula('#N/A', ctx), '#N/A');
    assert.equal(evaluateFormula('#DIV/0!', ctx), '#DIV/0!');
    assert.equal(evaluateFormula('#NAME?', ctx), '#NAME?');
  });
  it('lỗi lan truyền qua phép toán + IFERROR bắt được', () => {
    assert.equal(evaluateFormula('#VALUE!*2', ctx), '#VALUE!');
    assert.equal(evaluateFormula('IFERROR(#REF!,0)', ctx), 0);
    assert.equal(evaluateFormula('1+#NULL!', ctx), '#NULL!');
  });
  it('array literal vẫn nguyên vẹn', () => {
    assert.deepEqual(evaluateFormula('SUM([1,2;3,4])', ctx), 10);
  });
  it('SUBTOTAL có trong listFunctions', () => {
    assert.ok(listFunctions().includes('SUBTOTAL'));
  });
});
