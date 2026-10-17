// ============================================================
// Sheet IDE — P3 Formula bar (v3.63.0): Name Box, ✕/✓, Insert Function.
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

const html = read('sheet.html');
const css = read('sheet.css');
const edit = read('sheet.edit.js');
const interaction = read('sheet.interaction.js');
const sheetJs = read('sheet.js');
const nameboxSrc = read('sheet.namebox.js');
const functionsSrc = read('sheet.functions.js');

describe('P3 · Formula bar — cấu trúc', () => {
  it('Name Box không còn readonly + có nút dropdown', () => {
    assert.match(html, /id="fbAddr"/);
    assert.doesNotMatch(html, /id="fbAddr"[^>]*readonly/, 'Name Box phải nhập được');
    assert.match(html, /id="fbAddrDrop"/);
    assert.match(html, /id="nameDropdown"/);
  });

  it('fx là nút + có ✕/✓ (ẩn mặc định)', () => {
    assert.match(html, /<button[^>]*class="fb-fx" id="fbFx"/);
    assert.match(html, /id="fbCancel"[^>]*hidden/);
    assert.match(html, /id="fbEnter"[^>]*hidden/);
  });

  it('có dialog Insert Function thật (không dùng prompt)', () => {
    for (const id of [
      'insertFunctionDialog', 'ifxSearch', 'ifxCats', 'ifxCount',
      'ifxList', 'ifxInfo', 'ifxCancel', 'ifxInsert'
    ]) {
      assert.ok(html.includes(`id="${id}"`), 'thiếu ' + id);
    }
    assert.doesNotMatch(interaction, /Chèn hàm — tìm/, 'interaction còn prompt cũ');
    assert.doesNotMatch(interaction, /openInsertFunctionDialog/, 'hàm fx cũ chưa gỡ');
    assert.doesNotMatch(functionsSrc, /\bprompt\s*\(/, 'module mới không được dùng prompt');
  });

  it('CSS: dropdown Name Box + nút ✕/✓ + dialog', () => {
    assert.match(css, /\.name-dd\s*\{[^}]*position:\s*absolute/);
    assert.match(css, /\.fb-act\[hidden\]\s*\{\s*display:\s*none/);
    assert.match(css, /\.ifx-dialog\s*\{/);
    assert.match(css, /\.fb-addr:focus/);
  });

  it('sheet.js nạp namebox + functions', () => {
    assert.match(sheetJs, /import "\.\/sheet\.namebox\.js"/);
    assert.match(sheetJs, /import "\.\/sheet\.functions\.js"/);
  });

  it('edit.js: commit/cancel dùng chung cho Enter + nút', () => {
    assert.match(edit, /function commitFormulaBar\(\)/);
    assert.match(edit, /function cancelFormulaBar\(\)/);
    assert.match(edit, /function showFormulaBarActions\(on\)/);
    assert.match(edit, /fbCancelBtn\.addEventListener\("click", cancelFormulaBar\)/);
    assert.match(edit, /fbEnterBtn\.addEventListener\("click", commitFormulaBar\)/);
    assert.match(edit, /mousedown", \(e\) => e\.preventDefault\(\)/);
  });

  it('namebox: nhập tên/vùng/sheet + dropdown', () => {
    assert.match(nameboxSrc, /export function applyNameInput/);
    assert.match(nameboxSrc, /export function openNameDropdown/);
    assert.match(nameboxSrc, /parseRange/);
    assert.match(nameboxSrc, /switchSheet/);
    assert.match(nameboxSrc, /namedRanges/);
  });

  it('functions: category + chèn snippet + phím tắt', () => {
    assert.match(functionsSrc, /const CATEGORIES/);
    assert.match(functionsSrc, /Math & Trig/);
    assert.match(functionsSrc, /export function openInsertFunctionDialog/);
    assert.match(functionsSrc, /state\.editing\.value = snippet/);
    assert.match(functionsSrc, /getSelectionRange/);
    assert.match(functionsSrc, /scrollIntoView/);
  });
});

// ─── Runtime với DOM stub (module chạm document khi import) ───
installDom();
if (globalThis.window) {
  globalThis.window.addEventListener = () => {};
  globalThis.window.removeEventListener = () => {};
}
const { applyNameInput } = await import('../src/ui/sheet.namebox.js');
const { state } = await import('../src/ui/sheet.core.js');
const {
  openInsertFunctionDialog,
  closeInsertFunctionDialog
} = await import('../src/ui/sheet.functions.js');

function seed() {
  state.workbook = {
    activeSheet: 'S1',
    sheets: [
      { name: 'S1', rows: 20, cols: 10, cells: {} },
      { name: 'S2', rows: 10, cols: 5, cells: {} }
    ],
    namedRanges: {
      Vung: { sheet: 'S1', range: 'B2:C3' }
    }
  };
  state.selection.anchor = { r: 0, c: 0 };
  state.selection.focus = { r: 0, c: 0 };
  state.selection.extraRanges = [];
}

describe('P3 · Name Box — runtime', () => {
  it('A1 → nhảy ô', () => {
    seed();
    assert.equal(applyNameInput('C4'), true);
    assert.deepEqual(state.selection.focus, { r: 3, c: 2 });
  });

  it('A1:B2 → chọn vùng', () => {
    seed();
    assert.equal(applyNameInput('B2:C3'), true);
    assert.deepEqual(state.selection.anchor, { r: 1, c: 1 });
    assert.deepEqual(state.selection.focus, { r: 2, c: 2 });
  });

  it('tên đã đặt (không phân biệt hoa/thường)', () => {
    seed();
    assert.equal(applyNameInput('vung'), true);
    assert.deepEqual(state.selection.focus, { r: 2, c: 2 });
  });

  it('địa chỉ sai → false, không đổi selection', () => {
    seed();
    const before = { ...state.selection.focus };
    assert.equal(applyNameInput('XYZ'), false);
    assert.deepEqual(state.selection.focus, before);
    assert.equal(applyNameInput(''), false);
  });
});

describe('P3 · Insert Function — runtime', () => {
  it('mở/đóng dialog không ném', () => {
    seed();
    assert.doesNotThrow(() => openInsertFunctionDialog());
    assert.doesNotThrow(() => closeInsertFunctionDialog());
  });
});
