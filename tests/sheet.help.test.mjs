// sheet.help — hướng dẫn dạng dialog (không còn doc-sheet) + migration workbook.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { HELP_SECTIONS, filterHelpSections, openHelp } from '../src/ui/sheet.help.js';
import { createWorkbook, normalizeWorkbook } from '../src/core/table/workbook.js';
import { installDom } from './helpers.mjs';

describe('sheet.help · nội dung', () => {
  it('có đủ section, id duy nhất, title/body không rỗng', () => {
    assert.ok(HELP_SECTIONS.length >= 8);
    const ids = new Set();
    for (const s of HELP_SECTIONS) {
      assert.ok(s.id && !ids.has(s.id), 'id trùng/rỗng: ' + s.id);
      ids.add(s.id);
      assert.ok(s.title && s.body && s.body.length > 20, s.id);
    }
  });

  it('có mục Phím tắt & Tích hợp PenAutoWeb', () => {
    assert.ok(HELP_SECTIONS.some((s) => s.id === 'phim-tat'));
    assert.ok(HELP_SECTIONS.some((s) => s.id === 'penautoweb'));
  });

  it('filterHelpSections: rỗng → tất cả; theo tiêu đề; theo nội dung', () => {
    assert.equal(filterHelpSections('').length, HELP_SECTIONS.length);
    const byTitle = filterHelpSections('phím tắt');
    assert.equal(byTitle.length, 1);
    assert.equal(byTitle[0].id, 'phim-tat');
    const byBody = filterHelpSections('vlookup');
    assert.ok(byBody.some((s) => s.id === 'cong-thuc'));
    assert.equal(filterHelpSections('zzz-khong-co-xyz').length, 0);
  });
});

describe('sheet.help · dialog', () => {
  it('openHelp không ném (DOM stub)', () => {
    installDom();
    assert.doesNotThrow(() => openHelp());
    assert.doesNotThrow(() => openHelp('phim-tat'));
  });
});

describe('workbook · bỏ doc-sheet (tương thích ngược)', () => {
  it('createWorkbook không tạo sheet Hướng dẫn', () => {
    const wb = createWorkbook();
    assert.ok(wb.sheets.every((s) => !s.isDoc));
    assert.ok(!wb.sheets.some((s) => String(s.name).includes('Hướng dẫn')));
  });

  it('normalizeWorkbook không thêm doc-sheet mới', () => {
    const wb = normalizeWorkbook({ activeSheet: 'S1', sheets: [{ name: 'S1', cells: {} }] });
    assert.equal(wb.sheets.filter((s) => s.isDoc).length, 0);
  });

  it('normalizeWorkbook giữ doc-sheet cũ (không xoá dữ liệu)', () => {
    const wb = normalizeWorkbook({
      activeSheet: 'S1',
      sheets: [
        { name: 'S1', cells: {}, isDoc: false },
        { name: 'ℹ️ Hướng dẫn', cells: { A1: 'x' }, isDoc: true },
      ],
    });
    assert.equal(wb.sheets.filter((s) => s.isDoc).length, 1);
  });
});
