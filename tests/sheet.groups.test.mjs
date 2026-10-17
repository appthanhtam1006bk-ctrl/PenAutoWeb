// ============================================================
// Sheet IDE — P5c: nhóm sheet (v3.77.0) + Select All Sheets.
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

const layout = read('sheet.layout.js');
const datatools = read('sheet.datatools.js');
const sheets = read('sheet.sheets.js');
const interaction = read('sheet.interaction.js');
const statusbar = read('sheet.statusbar.js');
const core = read('sheet.core.js');
const css = read('sheet.css');

describe('P5c · cấu trúc nhóm sheet', () => {
  it('core có state.sheetGroup; CSS có tab grouped', () => {
    assert.match(core, /sheetGroup:\s*\[\]/);
    assert.match(css, /\.sheet-tab\.grouped\s*\{/);
    assert.match(css, /\.sheet-tab\.grouped:not\(\.active\)/);
  });

  it('layout: Ctrl/Shift-click + class grouped + bỏ nhóm khi click thường', () => {
    assert.match(layout, /toggleGroup\(name\)/);
    assert.match(layout, /extendGroupTo\(name\)/);
    assert.match(layout, /clearGroup\(\)/);
    assert.match(layout, /grouped \? "grouped"/);
    assert.match(layout, /e\.ctrlKey \|\| e\.metaKey/);
    assert.match(layout, /e\.shiftKey/);
  });

  it('định dạng áp dụng cho cả nhóm', () => {
    assert.match(datatools, /getGroupSheets\(\)/);
    assert.match(datatools, /for \(const sh of sheets\)[\s\S]{0,120}forEachSelectedCell/);
    assert.match(datatools, /Định dạng \$\{sheets\.length\} sheet/);
    assert.match(read('sheet.cells.js'), /getGroupSheets\(\)/);
  });

  it('menu tab có Chọn tất cả / Bỏ nhóm + handler', () => {
    assert.match(sheets, /label: "Chọn tất cả sheet", cmd: "groupAll"/);
    assert.match(sheets, /label: "Bỏ nhóm sheet", cmd: "ungroup"/);
    assert.match(interaction, /case "groupAll": selectAllSheets\(\)/);
    assert.match(interaction, /case "ungroup": clearGroup\(\)/);
  });

  it('status bar hiện [Nhóm n]', () => {
    assert.match(statusbar, /groupSize\(\)/);
    assert.match(statusbar, /\[Nhóm \$\{groupN\}\]/);
  });
});

// ─── Runtime ─────────────────────────────────────────────────
installDom();
if (globalThis.window) {
  globalThis.window.addEventListener = () => {};
  globalThis.window.removeEventListener = () => {};
}
const { state } = await import('../src/ui/sheet.core.js');
const {
  clearGroup,
  extendGroupTo,
  getGroup,
  getGroupSheets,
  groupSize,
  isGrouped,
  selectAllSheets,
  toggleGroup
} = await import('../src/ui/sheet.groups.js');

function seed() {
  state.workbook = {
    activeSheet: 'S1',
    sheets: [
      { name: 'S1', rows: 10, cols: 5, cells: {} },
      { name: 'S2', rows: 10, cols: 5, cells: {} },
      { name: 'S3', rows: 10, cols: 5, cells: {} },
      { name: 'Ẩn', rows: 10, cols: 5, cells: {}, hidden: true }
    ],
    namedRanges: {}
  };
  state.sheetGroup = [];
}

describe('P5c · runtime', () => {
  it('mặc định nhóm chỉ gồm sheet đang mở', () => {
    seed();
    assert.deepEqual(getGroup(), ['S1']);
    assert.equal(isGrouped('S1'), false);
    assert.equal(groupSize(), 1);
  });

  it('Ctrl: thêm/bớt sheet; luôn giữ sheet đang mở', () => {
    seed();
    toggleGroup('S2');
    assert.deepEqual(getGroup(), ['S1', 'S2']);
    assert.equal(isGrouped('S2'), true);
    toggleGroup('S2');
    assert.deepEqual(getGroup(), ['S1']);
    toggleGroup('S1');
    assert.deepEqual(getGroup(), ['S1']);
  });

  it('Shift: mở rộng dải theo thứ tự hiển thị', () => {
    seed();
    state.workbook.activeSheet = 'S2';
    extendGroupTo('S3');
    assert.deepEqual(getGroup(), ['S2', 'S3']);
    state.workbook.activeSheet = 'S3';
    extendGroupTo('S1');
    assert.deepEqual(getGroup(), ['S1', 'S2', 'S3']);
  });

  it('Select All: mọi sheet hiển thị, bỏ sheet ẩn; groupSheets đúng', () => {
    seed();
    selectAllSheets();
    assert.deepEqual(getGroup(), ['S1', 'S2', 'S3']);
    assert.deepEqual(getGroupSheets().map((s) => s.name), ['S1', 'S2', 'S3']);
    clearGroup();
    assert.deepEqual(getGroup(), ['S1']);
  });
});
