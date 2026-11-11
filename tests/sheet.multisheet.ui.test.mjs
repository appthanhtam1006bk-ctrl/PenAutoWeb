// ============================================================
// v3.104.0 — UI đa sheet: pick ô ở SHEET KHÁC khi đang nhập công
// thức + autocomplete tên sheet.
//   · sheetRefToken / refLabel / isCrossSheetPick
//   · showAutocomplete gợi ý tên sheet trước hàm
//   · applyAutocomplete chèn `Sheet2!` hoặc `SUM(`
//   · dây chuyền chuyển tab (sheet.layout) không làm mất nháp
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { installDom } from './helpers.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

installDom();
if (globalThis.window) {
  globalThis.window.addEventListener = () => {};
  globalThis.window.removeEventListener = () => {};
}
const sheetCore = await import('../src/ui/sheet.core.js');
const { state } = sheetCore;
// api._faItems/api._faSheets là binding `let` → phải đọc qua namespace (destructuring
// sẽ đóng băng giá trị lúc import).
const api = await import('../src/ui/sheet.edit.js');
const {
  sheetRefToken, refLabel, isCrossSheetPick, isFormulaLike,
  showAutocomplete, hideAutocomplete, applyAutocomplete, updateAutocompleteFromInput,
  extractFormulaRefs, formulaCtxAt, fxClassFor, cycleRefInInput
} = api;

const anchor = { getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 18 }) };

/** Input tối giản (giá trị + con trỏ) để thử chèn autocomplete. */
function fakeInput(value, cursor) {
  const inp = {
    value,
    selectionStart: cursor,
    selectionEnd: cursor,
    matches: (sel) => sel === 'input',
    setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; },
    getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 18 }),
    focus() {}
  };
  globalThis.document.activeElement = inp;
  return inp;
}

function useWorkbook(active, names) {
  state.workbook = {
    activeSheet: active,
    namedRanges: {},
    sheets: names.map((n) => ({ name: n, rows: 8, cols: 6, cells: {} }))
  };
  state.editing = null;
  return state.workbook;
}

describe('đa sheet UI — sheetRefToken / refLabel', () => {
  it('bọc nháy đơn khi tên không phải định danh, nhân đôi nháy lồng', () => {
    assert.equal(sheetRefToken('Sheet2'), 'Sheet2');
    assert.equal(sheetRefToken('S2'), 'S2');
    assert.equal(sheetRefToken('Bán hàng'), "'Bán hàng'");
    assert.equal(sheetRefToken('Xo$ng'), "'Xo$ng'");
    assert.equal(sheetRefToken("It's"), "'It''s'");
  });

  it('nháp ở Sheet1, vùng nhìn ở sheet khác → ref mang tên sheet', () => {
    useWorkbook('Bán hàng', ['Sheet1', 'Sheet2', 'Bán hàng']);
    state.editing = { r: 0, c: 1, sheet: 'Sheet1', value: '=Sheet2!A1' };
    assert.equal(isCrossSheetPick(), true);
    assert.equal(refLabel(2, 0, 2, 0), "'Bán hàng'!A3");
    assert.equal(refLabel(2, 0, 3, 2), "'Bán hàng'!A3:C4");
    // cùng sheet thì vẫn là địa chỉ trần (giống Excel)
    state.workbook.activeSheet = 'Sheet1';
    assert.equal(isCrossSheetPick(), false);
    assert.equal(refLabel(2, 0, 3, 2), 'A3:C4');
  });

  it('isFormulaLike: chỉ công thức mới được giữ nháp khi đổi tab', () => {
    assert.equal(isFormulaLike('=SUM(A1)'), true);
    assert.equal(isFormulaLike('5'), false);
    assert.equal(isFormulaLike('abc'), false);
  });
});

describe('đa sheet UI — autocomplete tên sheet', () => {
  it('gợi ý sheet trước hàm; loại sheet đang active / ẩn / chỉ đọc', () => {
    const wb = useWorkbook('Sheet1', ['Sheet1', 'Sheet2', 'Bán hàng', 'Secret', 'DocOnly']);
    wb.sheets[3].hidden = true;
    wb.sheets[4].isDoc = true;
    showAutocomplete('S', anchor, true);
    assert.deepEqual([...api._faSheets], ['Sheet2'], 'chỉ Sheet2 còn hợp lệ');
    assert.ok(api._faItems.indexOf('SUM') > api._faItems.indexOf('Sheet2'), 'hàm xếp sau sheet');
    assert.equal(api._faItems[0], 'Sheet2');
    hideAutocomplete();
    assert.equal(api._faSheets.size, 0, 'hide phải dọn danh sách');
  });

  it('sau dấu `!` (includeSheets=false) thì chỉ còn hàm', () => {
    useWorkbook('Sheet1', ['Sheet1', 'Sheet2']);
    showAutocomplete('SU', anchor, false);
    assert.equal(api._faSheets.size, 0);
    assert.ok(api._faItems.includes('SUM'));
    hideAutocomplete();
  });

  it('updateAutocompleteFromInput: nhận cả token có dấu; sau `!` không gợi ý sheet', () => {
    useWorkbook('Sheet1', ['Sheet1', 'Sheet2', 'Bán hàng']);

    const vn = fakeInput('=Bán', 4);
    updateAutocompleteFromInput(vn);
    assert.ok(api._faSheets.has('Bán hàng'), 'token tiếng Việt có dấu phải kích hoạt gợi ý sheet');

    const after = fakeInput('=Sheet2!A', 9);
    updateAutocompleteFromInput(after);
    assert.equal(api._faSheets.size, 0, 'sau dấu ! chỉ còn gợi ý hàm');
    hideAutocomplete();
    globalThis.document.activeElement = null;
  });

  it('applyAutocomplete: sheet → chèn `Sheet2!`; sheet có khoảng trắng → bọc nháy; hàm → `SUM(`', () => {
    useWorkbook('Sheet1', ['Sheet1', 'Sheet2', 'Bán hàng']);

    showAutocomplete('Sheet', anchor, true);
    let inp = fakeInput('=SUM(Sheet', 10);
    applyAutocomplete('Sheet2');
    assert.equal(inp.value, '=SUM(Sheet2!');
    assert.equal(inp.selectionStart, 12);

    showAutocomplete('Bán', anchor, true);
    inp = fakeInput('=Bán', 4);
    applyAutocomplete('Bán hàng');
    assert.equal(inp.value, "='Bán hàng'!");
    assert.equal(inp.selectionStart, 12);

    showAutocomplete('SU', anchor, false);
    inp = fakeInput('=SU', 3);
    applyAutocomplete('SUM');
    assert.equal(inp.value, '=SUM(');
    assert.equal(inp.selectionStart, 5);
    hideAutocomplete();
    globalThis.document.activeElement = null;
  });

  it('applyAutocomplete khi đang pick: đồng bộ bản nháp state.editing.value', () => {
    useWorkbook('Sheet3', ['Sheet1', 'Sheet2', 'Sheet3']);
    state.editing = { r: 0, c: 1, sheet: 'Sheet1', value: '=SUM(' };
    showAutocomplete('Sheet', anchor, true);
    assert.ok(api._faSheets.has('Sheet2'), 'Sheet2 (không phải sheet gốc/đang xem) phải được gợi ý');
    const inp = fakeInput('=SUM(Sheet', 10);
    applyAutocomplete('Sheet2');
    assert.equal(inp.value, '=SUM(Sheet2!');
    assert.equal(state.editing.value, inp.value, 'nháp ô gốc phải theo thanh công thức');
    globalThis.document.activeElement = null;
  });
});

describe('đa sheet UI — formula bar giữ tên sheet (hồi quy)', () => {
  it('extractFormulaRefs ghi nhận sheet của từng ref (kể cả tên bọc nháy)', () => {
    useWorkbook('Sheet1', ['Sheet1', 'Sheet2', 'Bán hàng']);
    assert.deepEqual(
      extractFormulaRefs("=SUM(Sheet2!A1:B2)+VLOOKUP(A1,'Bán hàng'!C3)"),
      [
        { sheet: 'Sheet2', r1: 0, c1: 0, r2: 1, c2: 1 },
        { sheet: null, r1: 0, c1: 0, r2: 0, c2: 0 },
        { sheet: 'Bán hàng', r1: 2, c1: 2, r2: 2, c2: 2 }
      ]
    );
  });

  it('formulaCtxAt: con trỏ vẫn chỉ đúng đối số khi ref mang tên sheet', () => {
    assert.deepEqual(
      formulaCtxAt("=VLOOKUP(Sheet2!A1, 'Bán hàng'!A1:B9, 2)", 20),
      { fn: 'VLOOKUP', arg: 1 }
    );
  });

  it('F4 xoay tham chiếu mà KHÔNG cắt tên sheet ở phần giống địa chỉ ô', () => {
    useWorkbook('Sheet1', ['Sheet1', 'Bán hàng']);
    state.editing = { r: 0, c: 0, sheet: 'Sheet1', value: "=SUM('Bán hàng'!A1)" };
    const inp = fakeInput("=SUM('Bán hàng'!A1)", 17);
    assert.equal(cycleRefInInput(inp), true);
    assert.equal(inp.value, "=SUM('Bán hàng'!$A$1)");
    assert.equal(state.editing.value, inp.value, 'nháp phải theo sau khi F4');
    assert.equal(cycleRefInInput(inp), true);
    assert.equal(inp.value, "=SUM('Bán hàng'!A$1)");
    state.editing = null;
    globalThis.document.activeElement = null;
  });

  it('fxClassFor: chỉ tô sáng ref thuộc sheet đang nhìn', () => {
    useWorkbook('Sheet1', ['Sheet1', 'Sheet2']);
    state.fxRefs = [{ sheet: 'Sheet2', r1: 0, c1: 0, r2: 1, c2: 1 }];
    assert.equal(fxClassFor(0, 0), '');
    state.fxRefs = [{ sheet: 'Sheet1', r1: 0, c1: 0, r2: 1, c2: 1 }];
    assert.equal(fxClassFor(0, 0), 'ref-highlight-a');
    state.fxRefs = [];
  });
});

describe('đa sheet UI — dây chuyền chuyển tab', () => {
  const layout = read('sheet.layout.js');
  const render = read('sheet.render.js');
  const interaction = read('sheet.interaction.js');
  const edit = read('sheet.edit.js');

  it('switchSheet giữ nháp công thức, commit dữ thường', () => {
    assert.match(layout, /const picking = !!\(state\.editing && isFormulaLike\(state\.editing\.value\)\)/);
    assert.match(layout, /if \(state\.editing && !picking\) commitEdit\(\)/);
    assert.match(layout, /if \(!picking\) state\.editing = null/);
    assert.match(layout, /if \(picking\)[\s\S]*?fbValue\.focus\(/);
  });

  it('mousedown trên tab không được làm blur ô đang soạn', () => {
    assert.match(layout, /if \(state\.editing && isFormulaLike\(state\.editing\.value\)\) e\.preventDefault\(\)/);
  });

  it('không hiện ô soạn thảo trên sheet lạ; pick dùng thanh công thức', () => {
    assert.match(render, /state\.editing && state\.workbook\.activeSheet === state\.editing\.sheet/);
    assert.match(interaction, /editingInputEl\(\) \|\| \(isCrossSheetPick\(\) \? fbValue : null\)/);
  });

  it('commit/cancel luôn quay về sheet gốc của ô đang sửa', () => {
    assert.match(edit, /state\.editing = \{ r, c, sheet: s\.name, value \}/);
    assert.match(edit, /const s = editingSheet\(\);/);
    assert.match(edit, /if \(ed && ed\.sheet && state\.workbook\.activeSheet !== ed\.sheet\)/);
  });
});

// ============================================================
// v3.109.0 — computeCell (đường render thật) với 2 sheet
// ============================================================
describe('đa sheet UI — computeCell với toàn cột và tên sheet khác hoa thường', () => {
  function useFormulaBook() {
    state.workbook = {
      activeSheet: 'Sheet1',
      namedRanges: {},
      sheets: [
        {
          name: 'Sheet1', rows: 20, cols: 5, cells: {
            A1: 'Ma', A2: 'A01', A3: 'A02',
            B2: '=VLOOKUP(A2,DanhMuc!A:B,2,0)',
            B3: '=SUM(danhmuc!D:D)',
            B4: '=SUM(DanhMuc!2:3)'
          }
        },
        {
          name: 'DanhMuc', rows: 20, cols: 5, cells: {
            A1: 'Ma', B1: 'Ten', D1: 'Gia',
            A2: 'A01', B2: 'Ao thun', D2: 100,
            A3: 'A02', B3: 'Quan', D3: 200
          }
        }
      ]
    };
    state.formulaCache.clear();
    state.formulaStack.clear();
  }

  it('VLOOKUP toàn cột chéo sheet tính đúng trong computeCell', () => {
    useFormulaBook();
    assert.equal(sheetCore.computeCell('Sheet1', 1, 1), 'Ao thun');
  });

  it('tên sheet sai hoa thường + toàn cột/toàn hàng', () => {
    useFormulaBook();
    assert.equal(sheetCore.computeCell('Sheet1', 2, 1), 300);
    assert.equal(sheetCore.computeCell('Sheet1', 3, 1), 300);
  });

  it('sửa dữ liệu sheet nguồn + clear cache → giá trị mới', () => {
    useFormulaBook();
    assert.equal(sheetCore.computeCell('Sheet1', 1, 1), 'Ao thun');
    state.workbook.sheets[1].cells.B2 = 'Ao the thao';
    sheetCore.invalidateFormulaCache();
    assert.equal(sheetCore.computeCell('Sheet1', 1, 1), 'Ao the thao');
  });
});
