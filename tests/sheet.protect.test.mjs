// ============================================================
// Sheet IDE — P10: Protect Sheet (v3.88.0).
// Khóa chỉnh sửa dữ liệu/định dạng kiểu Excel Review.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  createWorkbook,
  createSheet,
  normalizeWorkbook,
  getActiveSheet
} from '../src/core/table/workbook.js';
import { installDom } from './helpers.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const protect = read('sheet.protect.js');
const html = read('sheet.html');

describe('P10 · Protect Sheet', () => {
  it('module: API + wiring + không dùng mật khẩu', () => {
    assert.match(protect, /export function isProtected/);
    assert.match(protect, /export function blockIfProtected/);
    assert.match(protect, /export function toggleProtect/);
    assert.match(protect, /export function syncProtectUI/);
    assert.match(protect, /btnProtectSheet/);
    assert.match(protect, /addEventListener\("click", toggleProtect\)/);
    assert.doesNotMatch(protect, /prompt\(|password\s*[:=]/i);
  });

  it('ribbon Review có nút Bảo vệ', () => {
    assert.match(html, /id="btnProtectSheet"/);
    const review = html.slice(html.indexOf('data-ribbon-panel="review"'));
    assert.ok(review.indexOf('btnProtectSheet') < review.indexOf('</div>\n    </div>'));
  });

  it('guard phủ các đường ghi dữ liệu chính', () => {
    for (const file of [
      'sheet.edit.js', 'sheet.clipboard.js', 'sheet.datatools.js',
      'sheet.cells.js', 'sheet.clear.js', 'sheet.filtersort.js',
      'sheet.interaction.js', 'sheet.xlsio.js'
    ]) {
      assert.match(read(file), /blockIfProtected/, 'thiếu guard: ' + file);
    }
    assert.match(read('sheet.js'), /import "\.\/sheet\.protect\.js"/);
  });

  it('readonly menus + toolbar nhận biết protected', () => {
    assert.match(read('sheet.menus.js'), /s\.isDoc \|\| s\.protected/);
    assert.match(read('sheet.layout.js'), /s\.isDoc \|\| s\.protected/);
    assert.match(read('sheet.layout.js'), /btnProtectSheet/);
  });

  it('workbook: protected mặc định false, normalize giữ boolean', () => {
    const wb = createWorkbook();
    assert.equal(wb.sheets[0].protected, false);
    assert.equal(createSheet('X').protected, false);

    wb.sheets[0].protected = true;
    normalizeWorkbook(wb);
    assert.equal(wb.sheets[0].protected, true);

    wb.sheets[0].protected = 'yes';
    normalizeWorkbook(wb);
    assert.equal(wb.sheets[0].protected, false);
  });
});

installDom();
if (globalThis.window) {
  globalThis.window.addEventListener = () => {};
  globalThis.window.removeEventListener = () => {};
}
const { state } = await import('../src/ui/sheet.core.js');
const protectApi = await import('../src/ui/sheet.protect.js');

describe('P10 · runtime isProtected', () => {
  it('đọc đúng cờ protected của sheet đang chọn', () => {
    const s = getActiveSheet(state.workbook);
    s.protected = false;
    assert.equal(protectApi.isProtected(), false);

    s.protected = true;
    assert.equal(protectApi.isProtected(), true);
    assert.equal(protectApi.isProtected({ protected: true }), true);
    assert.equal(protectApi.isProtected({}), false);

    s.protected = false;
  });
});
