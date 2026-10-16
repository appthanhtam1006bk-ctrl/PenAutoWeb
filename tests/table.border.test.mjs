// table.border — hồi quy: getBorder nhận được toạ độ (sheet, row, col).
// Bug gốc: getBorder(sheet, addr) nhưng 4 caller UI gọi getBorder(s, r, c)
// → String(r).toUpperCase() tra sai khoá → luôn null (info pane/mini-toolbar).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setBorder, getBorder } from '../src/core/table/workbook.js';
import { makeAddr } from '../src/core/table/addr.js';

const sheet = () => ({ name: 'S', borders: {} });

describe('getBorder', () => {
  it('đọc theo toạ độ (sheet, row, col)', () => {
    const s = sheet();
    setBorder(s, 'B2', 'top', 'thin', '#000000');
    assert.equal(makeAddr(1, 1), 'B2');
    const b = getBorder(s, 1, 1);
    assert.ok(b && b.top, 'phải thấy viền top của B2');
  });
  it('vẫn hỗ trợ (sheet, addr) — backward-compat', () => {
    const s = sheet();
    setBorder(s, 'C3', 'bottom', 'medium', '#ff0000');
    assert.ok(getBorder(s, 'C3')?.bottom);
  });
  it('ô không có viền → null', () => {
    assert.equal(getBorder(sheet(), 0, 0), null);
  });
});
