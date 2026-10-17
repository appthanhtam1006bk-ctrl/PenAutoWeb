// ============================================================
// Sheet IDE — P5 Sheet tabs (v3.66.0): 4 nav SVG · Tab Color · bỏ close.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { normalizeWorkbook } from '../src/core/table/workbook.js';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const html = read('sheet.html');
const css = read('sheet.css');
const layout = read('sheet.layout.js');
const interaction = read('sheet.interaction.js');
const sheets = read('sheet.sheets.js');
const bar = html.slice(html.indexOf('<div class="sheet-tabs">'), html.indexOf('<div class="tab-list"'));

describe('P5 · Sheet tabs — cấu trúc', () => {
  it('4 nút cuộn + nút thêm sheet dùng SVG', () => {
    for (const id of ['tabNavFirst', 'tabNavLeft', 'tabNavRight', 'tabNavLast']) {
      assert.ok(bar.includes(`id="${id}"`), 'thiếu ' + id);
      assert.ok(layout.includes(`"${id}"`), 'chưa wire ' + id);
    }
    assert.ok(bar.includes('id="btnAddSheetTab"'));
    assert.equal((bar.match(/<svg /g) || []).length, 5, 'phải có 5 icon SVG');
    assert.doesNotMatch(bar, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, 'còn emoji');
  });

  it('bỏ nút close trên tab (Excel không có)', () => {
    assert.doesNotMatch(layout, /data-close/);
    assert.doesNotMatch(layout, /querySelectorAll\("\.close"\)/);
    assert.doesNotMatch(css, /\.sheet-tab \.close/);
  });

  it('tab có thanh màu + render data-tab-color', () => {
    assert.match(layout, /data-tab-color="\$\{color\}"/);
    assert.match(layout, /--tab-color:\$\{color\}/);
    assert.match(css, /\.sheet-tab\[data-tab-color\]:not\(\[data-tab-color=""\]\)::after/);
    assert.match(css, /--tab-nav-w:\s*24px/);
  });

  it('context menu (registry) có Màu tab + palette + handler', () => {
    assert.match(sheets, /const MENU_TAB_COLORS = \[/);
    assert.match(sheets, /label: "Màu tab"/);
    assert.match(sheets, /cmd: "tabColor:" \+ hex/);
    assert.match(sheets, /registerMenu\("sheetTab"/);
    assert.match(interaction, /if \(cmd\.startsWith\("tabColor:"\)\)/);
    assert.match(interaction, /function setActiveTabColor/);
    assert.match(interaction, /delete s\.tabColor/);
    assert.match(css, /\.ctx-color-dot/);
  });

  it('cập nhật trạng thái first/last theo vị trí cuộn', () => {
    assert.match(layout, /const atStart = tabListEl\.scrollLeft <= 0/);
    assert.match(layout, /const atEnd = /);
    assert.match(layout, /if \(first\) first\.disabled = atStart/);
    assert.match(layout, /if \(last\) last\.disabled = atEnd/);
  });
});

describe('P5 · tabColor bền qua normalize', () => {
  it('giữ tabColor khi normalize workbook', () => {
    const wb = normalizeWorkbook({
      activeSheet: 'S1',
      sheets: [{ name: 'S1', cells: {}, tabColor: '#c00000' }]
    });
    assert.equal(wb.sheets[0].tabColor, '#c00000');
  });
});
