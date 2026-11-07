// ============================================================
// Sheet IDE — P2f: Styles gallery (v3.83.0).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const html = read('sheet.html');
const css = read('sheet.css');
const styles = read('sheet.styles.js');
const sheetJs = read('sheet.js');

describe('P2f · Cell Styles + Format as Table', () => {
  it('HTML: 2 nút Styles bật (không disabled)', () => {
    assert.match(html, /id="btnCellStyles"/);
    assert.match(html, /id="btnFormatTable"/);
    assert.doesNotMatch(html, /Kiểu ô \(Cell Styles\) — chưa hỗ trợ/);
    assert.doesNotMatch(html, /Định dạng dạng bảng — chưa hỗ trợ/);
  });

  it('styles.js: gallery cell + table mở dialog Tạo bảng thật (P11)', () => {
    assert.match(styles, /const CELL_STYLES = \[/);
    assert.match(styles, /const TABLE_STYLES = \[/);
    assert.match(styles, /export function openCellStyles/);
    assert.match(styles, /export function openTableStyles/);
    assert.match(styles, /applyFormat\(\{ \.\.\.style\.patch \}\)/);
    assert.match(styles, /openCreateTableDialog\(null, style\.styleId\)/, 'Format as Table mở dialog tạo bảng');
    assert.match(styles, /styleId: "TableStyleMedium2"/, 'mapping blue → Medium2');
    assert.match(styles, /styleId: "TableStyleMedium6"/, 'mapping green → Medium6');
    assert.doesNotMatch(styles, /function applyTableStyle/, 'paint-only cũ đã gỡ');
  });

  it('CSS gallery + wire sheet.js', () => {
    assert.match(css, /\.style-pop\s*\{[^}]*position:\s*fixed/);
    assert.match(css, /\.style-item\s*\{/);
    assert.match(css, /\.style-prev-table/);
    assert.match(sheetJs, /import "\.\/sheet\.styles\.js"/);
  });

  it('có đủ style Tốt/Xấu/Trung tính + number', () => {
    for (const k of ['good', 'bad', 'neutral', 'title', 'h1', 'comma', 'currency', 'percent', 'normal']) {
      assert.ok(styles.includes('key: "' + k + '"'), 'thiếu style ' + k);
    }
  });
});
