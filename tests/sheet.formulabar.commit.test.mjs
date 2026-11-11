// ============================================================
// v3.110.0 — Thanh công thức: Enter chỉ nhập vào ô đang sửa.
// Hồi quy lỗi "Enter không kết thúc công thức ở B1 mà copy xuống B2":
//   · commitFormulaBar ghi vào ô CHỐT lúc focus, dời con trỏ xuống 1 hàng
//   · nội dung thanh công thức được làm mới theo ô mới (không còn text cũ)
//   · blur sau Enter KHÔNG ghi lại công thức cũ vào ô mới
//   · blur khi người dùng bấm sang ô khác vẫn ghi về ô gốc (Excel)
// ============================================================
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers.mjs';

installDom();
if (globalThis.window) {
  globalThis.window.addEventListener = () => {};
  globalThis.window.removeEventListener = () => {};
}

const { state, fbValue } = await import('../src/ui/sheet.core.js');
const {
  commitFormulaBar, cancelFormulaBar, onFbFocus, onFbBlur, onEditKey, beginEdit
} = await import('../src/ui/sheet.edit.js');
const { getCellAt } = await import('../src/core/table/sparse.js');

function seed(cells = { A1: 1 }) {
  state.workbook = {
    activeSheet: 'S1',
    namedRanges: {},
    sheets: [{ name: 'S1', rows: 20, cols: 5, cells }]
  };
  state.selection.anchor = { r: 0, c: 1 };
  state.selection.focus = { r: 0, c: 1 };
  state.selection.extraRanges = [];
  state.editing = null;
  state.copyRange = null;
  state.cutRange = null;
  fbValue.value = '';
}

const cellAt = (r, c) => getCellAt(state.workbook.sheets[0].cells, r, c);
const focus = () => state.selection.focus;

describe('v3.110.0 — Enter ở thanh công thức không copy công thức xuống ô dưới', () => {
  beforeEach(() => seed());

  it('Enter nhập vào ô B1 rồi dời xuống B2, thanh công thức làm mới', () => {
    onFbFocus();                       // đang đứng ở B1
    fbValue.value = '=A1+2';
    commitFormulaBar();
    assert.equal(cellAt(0, 1), '=A1+2');
    assert.deepEqual(focus(), { r: 1, c: 1 });
    assert.equal(fbValue.value, '', 'thanh công thức phải hiện nội dung B2, không giữ text cũ');
  });

  it('blur ngay sau Enter không ghi công thức cũ vào B2 (lỗi gốc)', () => {
    onFbFocus();
    fbValue.value = '=A1+Sheet2!A1';
    commitFormulaBar();                // Enter
    onFbBlur();                        // trình duyệt blur sau khi render/dời ô
    assert.equal(cellAt(0, 1), '=A1+Sheet2!A1');
    assert.ok(cellAt(1, 1) == null, 'B2 không được nhận bản sao công thức');
    assert.deepEqual(focus(), { r: 1, c: 1 });
  });

  it('blur khi đang gõ mà bấm sang ô khác → ghi về ô gốc, không ghi ô mới', () => {
    onFbFocus();                       // bắt đầu sửa B1
    fbValue.value = '42';
    state.selection.focus = { r: 5, c: 3 };   // người dùng bấm ô D6 trước khi blur
    onFbBlur();
    assert.equal(cellAt(0, 1), 42);
    assert.equal(cellAt(5, 3) == null, true);
    assert.deepEqual(focus(), { r: 5, c: 3 });
  });

  it('blur lần hai (không có phiên sửa) không ghi gì', () => {
    onFbBlur();
    assert.equal(cellAt(0, 1) == null, true);
    assert.deepEqual(focus(), { r: 0, c: 1 });
  });

  it('Esc hủy: không ghi ô nào, thanh công thức trở lại nội dung ô', () => {
    onFbFocus();
    fbValue.value = '=A1+99';
    cancelFormulaBar();
    onFbBlur();
    assert.equal(cellAt(0, 1) == null, true);
    assert.equal(fbValue.value, '');
  });

  it('sửa ô bằng Enter (in-cell) cũng chỉ ghi 1 ô rồi dời xuống', () => {
    beginEdit(0, 1);
    state.editing.value = '=A1*2';
    const e = { key: 'Enter', shiftKey: false, preventDefault() {}, stopPropagation() {} };
    onEditKey(e);
    assert.equal(cellAt(0, 1), '=A1*2');
    assert.equal(cellAt(1, 1) == null, true);
    assert.deepEqual(focus(), { r: 1, c: 1 });
  });
});
