// ============================================================
// Sheet IDE — P4c: text overflow sang ô trống + căn số (Excel 2021).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const render = readFileSync(join(ui, 'sheet.render.js'), 'utf8');
const css = readFileSync(join(ui, 'sheet.css'), 'utf8');

describe('P4c · overflow văn bản', () => {
  it('chỉ tràn khi text, không wrap/căn chỉnh/merged', () => {
    assert.match(render, /typeof computed === "string" && computed !== "" && !isErrorValue\(computed\)/);
    assert.match(render, /!fmt\?\.wrap && !fmt\?\.align && !anchorInfo/);
    assert.match(render, /mergedCellsAnchor\.has\(r \+ "_" \+ cc\)/);
  });

  it('dừng ở ô có dữ liệu hoặc cột ẩn', () => {
    assert.match(render, /!isColHidden\(s, cc\)/);
    assert.match(render, /cells\[makeAddr\(r, cc\)\] == null \|\| cells\[makeAddr\(r, cc\)\] === ""/);
  });

  it('đánh dấu .overflow + span .cell-text (không chặn chuột)', () => {
    assert.match(render, /if \(overflow\) cls\.push\("overflow"\)/);
    assert.match(render, /overflow \? `<span class="cell-text">\$\{esc\(display\)\}<\/span>` : esc\(display\)/);
    assert.match(css, /\.cell\.overflow\s*\{[^}]*overflow:\s*visible/);
    assert.match(css, /\.cell-text\s*\{[^}]*position:\s*absolute/);
    assert.match(css, /\.cell-text\s*\{[^}]*pointer-events:\s*none/);
  });
});

describe('P4c · căn số/boolean + màu Excel', () => {
  it('số căn phải, boolean căn giữa (cả kết quả công thức)', () => {
    assert.match(css, /\.cell\.num\s*\{[^}]*text-align:\s*right/);
    assert.match(css, /\.cell\.bool\s*\{[^}]*text-align:\s*center/);
    assert.match(render, /typeof computed === "number"[\s\S]{0,120}cls\.push\("num"\)/);
    assert.match(render, /typeof computed === "boolean"[\s\S]{0,120}cls\.push\("bool"\)/);
  });

  it('bỏ màu xanh số / vàng boolean / xanh-italic công thức', () => {
    const num = css.slice(css.indexOf('.cell.num'), css.indexOf('.cell.num') + 90);
    assert.doesNotMatch(num, /accent-green/, 'số không còn màu xanh');
    const bool = css.slice(css.indexOf('.cell.bool'), css.indexOf('.cell.bool') + 90);
    assert.doesNotMatch(bool, /accent-amber/, 'boolean không còn màu vàng');
    const formula = css.slice(css.indexOf('.cell.formula'), css.indexOf('.cell.formula') + 80);
    assert.doesNotMatch(formula, /font-style|accent-blue/, 'công thức hiển thị như Excel');
  });
});
