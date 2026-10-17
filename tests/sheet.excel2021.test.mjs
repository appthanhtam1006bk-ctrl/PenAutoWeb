// ============================================================
// Sheet IDE — Excel 2021 (v3.23): theme Sáng/Tối · ribbon 8 tab ·
// Format Cells dialog (Ctrl+1). Guard text trên src/ui.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const html = readFileSync(join(ui, 'sheet.html'), 'utf8');
const css = readFileSync(join(ui, 'sheet.css'), 'utf8');
const ribbon = readFileSync(join(ui, 'sheet.ribbon.js'), 'utf8');
const cells = readFileSync(join(ui, 'sheet.cells.js'), 'utf8');

describe('Sheet IDE — Excel 2021 ribbon (9 tab)', () => {
  it('có đủ 9 tab', () => {
    const n = (html.match(/class="ribbon-tab(?: active)?"/g) || []).length;
    assert.equal(n, 9, `phải có 9 ribbon-tab, hiện ${n}`);
    for (const tab of ['home', 'insert', 'pagelayout', 'formulas', 'data', 'review', 'view', 'help', 'penautoweb']) {
      assert.match(html, new RegExp(`data-ribbon-tab="${tab}"`), `thiếu tab ${tab}`);
      assert.match(html, new RegExp(`data-ribbon-panel="${tab}"`), `thiếu panel ${tab}`);
    }
  });
  it('nút ribbon mới được wire', () => {
    for (const id of ['btnFormatCells', 'btnPLGridlines', 'btnPLFreeze', 'btnPLPrint', 'btnFxInsert', 'btnTracePrec', 'btnTraceDep', 'btnTraceClear', 'btnRevComment', 'btnRevValidation', 'btnRevError', 'btnHelpAbout']) {
      assert.ok(html.includes(`id="${id}"`), 'thiếu nút ' + id);
      assert.ok(ribbon.includes(`$("${id}")`), 'thiếu wire ' + id);
    }
  });
});

describe('Sheet IDE — theme Sáng/Tối', () => {
  it('nút theme + persistence + apply', () => {
    assert.ok(html.includes('id="btnTheme"'), 'thiếu nút btnTheme');
    assert.match(ribbon, /initSheetTheme/, 'thiếu initSheetTheme');
    assert.match(ribbon, /localStorage/, 'thiếu localStorage');
    assert.match(ribbon, /setAttribute\("data-theme"/, 'thiếu apply data-theme');
  });
  it('CSS có nhánh dark theme', () => {
    assert.match(css, /:root\[data-theme="dark"\]\s*\{/, 'thiếu :root[data-theme="dark"]');
    assert.match(css, /--bg-app:\s*#0f172a/, 'thiếu biến nền tối');
  });
});

describe('Sheet IDE — Home ribbon nhóm Excel 2021 + đồng bộ icon', () => {
  it('đủ nhóm Clipboard/Font/Alignment/Number/Styles/Cells/Editing', () => {
    for (const g of ['Clipboard', 'Font', 'Alignment', 'Number', 'Styles', 'Cells', 'Editing']) {
      assert.ok(html.includes(`<div class="rg-label">${g}</div>`), 'thiếu nhóm ' + g);
    }
  });
  it('nút Home mới (Merge & Center · Conditional Format · Decimal) được wire', () => {
    for (const id of ['btnMergeCenter', 'btnCondFormat', 'btnIncDecimal', 'btnDecDecimal']) {
      assert.ok(html.includes(`id="${id}"`), 'thiếu nút ' + id);
      assert.ok(ribbon.includes(`$("${id}")`), 'thiếu wire ' + id);
    }
  });
  it('icon context menu đồng bộ icon ribbon (không còn xanh #2b579a)', () => {
    assert.doesNotMatch(css, /#2b579a/, 'ctx icon không được dùng màu xanh riêng');
    assert.match(css, /\.ctx-icon[\s\S]{0,120}color:\s*var\(--text-2\)/, 'ctx icon phải theo var(--text-2) như ribbon');
  });
  it('có nút disabled đủ layout Excel (font combo, căn dọc, thụt lề, styles) + Fill thật', () => {
    assert.match(html, /rg-select rg-fontname/, 'thiếu combo phông chữ');
    assert.match(html, /disabled title="Căn trên/, 'thiếu căn dọc');
    assert.match(html, /disabled title="Tăng thụt lề/, 'thiếu thụt lề');
    assert.match(html, /id="btnFormatTable"/, 'thiếu Format as Table');
    assert.match(html, /id="btnCellStyles"/, 'thiếu Cell Styles');
    assert.match(html, /id="fillSplitBtn"/, 'thiếu Fill dropdown');
    assert.match(html, /id="btnFillDropdown"/, 'thiếu nút mở Fill dropdown');
    assert.match(css, /\.rg-select\b/, 'thiếu CSS .rg-select');
  });
});

describe('Sheet IDE — Format Cells dialog (Ctrl+1)', () => {
  it('có dialog + phần tử điều khiển', () => {
    assert.ok(html.includes('id="formatCellsDialog"'), 'thiếu dialog');
    for (const id of ['fcNumberCat', 'fcDecimals', 'fcAlign', 'fcWrap', 'fcColor', 'fcBg', 'fcApply', 'fcCancel', 'fcNote']) {
      assert.ok(html.includes(`id="${id}"`), 'thiếu ' + id);
    }
    assert.equal((html.match(/data-fc-tab=/g) || []).length, 4, 'phải có 4 tab con');
  });
  it('hàm mở/áp dụng + phím tắt Ctrl+1', () => {
    assert.match(cells, /function openFormatCellsDialog\(\)/, 'thiếu openFormatCellsDialog');
    assert.match(cells, /function applyFormatCellsDialog\(\)/, 'thiếu applyFormatCellsDialog');
    assert.match(cells, /export \{[^}]*openFormatCellsDialog/m, 'chưa export openFormatCellsDialog');
    assert.match(ribbon, /e\.key === "1"/, 'thiếu phím tắt Ctrl+1');
    assert.match(ribbon, /openFormatCellsDialog\(\)/, 'thiếu gọi openFormatCellsDialog');
  });
  it('CSS dialog Format Cells', () => {
    assert.match(css, /#formatCellsDialog \.fc-tabs\s*\{/, 'thiếu .fc-tabs');
    assert.match(css, /#formatCellsDialog \.fc-toggle\.active\s*\{/, 'thiếu .fc-toggle.active');
  });
});
