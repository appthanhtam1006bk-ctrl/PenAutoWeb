// ============================================================
// Sheet IDE — P19: AutoFilter trên ô/vùng bất kỳ (v3.98.0).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { installDom } from './helpers.mjs';

import {
  createWorkbook,
  normalizeWorkbook
} from '../src/core/table/workbook.js';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const render = read('sheet.render.js');
const filtersort = read('sheet.filtersort.js');
const interaction = read('sheet.interaction.js');
const core = read('sheet.core.js');
const css = read('sheet.css');

describe('P19 · AutoFilter UI', () => {
  it('status bar chỉ còn "Sẵn sàng"', () => {
    assert.match(core, /const SHEET_READY_TEXT = "Sẵn sàng";/);
    assert.doesNotMatch(core, /paste từ Excel/);
  });

  it('nút lọc nằm trong ô header + funnel active', () => {
    assert.match(render, /getFilterRange/);
    assert.match(render, /autofilter-btn/);
    assert.match(render, /data-filter-col/);
    assert.match(render, /filter-header/);
    assert.doesNotMatch(render, /class="col-filter"/);
    assert.match(css, /\.autofilter-btn\.active/);
  });

  it('range selection + menu Excel + guard trong ô', () => {
    assert.match(filtersort, /function resolveFilterRange/);
    assert.match(filtersort, /function usedBounds/);
    assert.match(filtersort, /getFilterRange/);
    assert.match(filtersort, /Bộ lọc văn bản/);
    assert.match(filtersort, /Sắp xếp A → Z/);
    assert.match(filtersort, /Xóa bộ lọc khỏi/);
    assert.match(interaction, /closest\("\.autofilter-btn"\)/);
    assert.match(interaction, /openFilterDropdown\(c/);
  });
});

describe('P19 · normalize filterRange', () => {
  it('giữ range hợp lệ + filter theo cột', () => {
    const wb = createWorkbook();
    const s = wb.sheets[0];
    s.rows = 10;
    s.cols = 4;
    s.autoFilter = true;
    s.filterRange = { r1: 0, c1: 1, r2: 99, c2: 20 };
    normalizeWorkbook(wb);
    assert.deepEqual(s.filterRange, { r1: 0, c1: 1, r2: 9, c2: 3 });
    assert.equal(s.autoFilter, true);
  });

  it('filterRange sai → null; filters cũ tự suy ra vùng', () => {
    const wb = createWorkbook();
    const s = wb.sheets[0];
    s.rows = 10;
    s.cols = 3;
    s.filterRange = { r1: 5, c1: 0, r2: 1, c2: 2 };
    normalizeWorkbook(wb);
    assert.equal(s.filterRange, null);

    s.cells = { A1: 'H', A2: 'x', C4: 'y' };
    s.filters = { 2: { values: ['y'] } };
    normalizeWorkbook(wb);
    assert.equal(s.autoFilter, true);
    assert.deepEqual(s.filterRange, { r1: 0, c1: 0, r2: 3, c2: 2 });
  });
});

installDom();
if (globalThis.window) {
  globalThis.window.addEventListener = () => {};
  globalThis.window.removeEventListener = () => {};
}
const { isRowVisible, hasActiveFilter, getFilterRange } = await import('../src/ui/sheet.core.js');

describe('P19 · lọc chỉ trong vùng AutoFilter', () => {
  function makeSheet() {
    const wb = createWorkbook();
    const s = wb.sheets[0];
    s.rows = 10;
    s.cols = 3;
    s.cells = {
      A1: 'Ten', B1: 'Vung',
      A2: 'An', B2: 'Bac',
      A3: 'Binh', B3: 'Nam',
      A4: 'Chi', B4: 'Bac',
      A5: 'Dung', B5: 'Nam'
    };
    s.autoFilter = true;
    s.filterRange = { r1: 0, c1: 0, r2: 4, c2: 1 };
    s.filters = { 1: { values: ['Bac'] } };
    return s;
  }

  it('header + hàng khớp hiện, hàng khác ẩn, ngoài range vẫn hiện', () => {
    const s = makeSheet();
    assert.equal(isRowVisible(s, 0), true);
    assert.equal(isRowVisible(s, 1), true);
    assert.equal(isRowVisible(s, 2), false);
    assert.equal(isRowVisible(s, 3), true);
    assert.equal(isRowVisible(s, 4), false);
    assert.equal(isRowVisible(s, 6), true);
    assert.equal(hasActiveFilter(s), true);
  });

  it('filter ngoài range bị bỏ qua', () => {
    const s = makeSheet();
    s.filters = { 2: { values: ['khong-co'] } };
    for (let r = 0; r < 10; r++) assert.equal(isRowVisible(s, r), true);
    assert.equal(hasActiveFilter(s), false);
  });

  it('getFilterRange clamp + trả null khi tắt AutoFilter', () => {
    const s = makeSheet();
    s.filterRange = { r1: -5, c1: -2, r2: 99, c2: 99 };
    assert.deepEqual(getFilterRange(s), { r1: 0, r2: 9, c1: 0, c2: 2 });
    s.autoFilter = false;
    assert.equal(hasActiveFilter(s), false);
  });
});
