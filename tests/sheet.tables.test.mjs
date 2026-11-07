// ============================================================
// Sheet IDE — P11: Excel Tables UI (v3.106.0).
// Create Table + Table Tools + render banding + wiring.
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
const tables = read('sheet.tables.js');
const sheetJs = read('sheet.js');
const render = read('sheet.render.js');
const edit = read('sheet.edit.js');
const keyboard = read('sheet.keyboard.js');
const layout = read('sheet.layout.js');
const help = read('sheet.help.js');

describe('P11 · HTML: tab + panel Table Tools', () => {
  it('tab ngữ cảnh Bảng + panel ẩn mặc định', () => {
    assert.match(html, /data-ribbon-tab="tabletools" hidden>Bảng</);
    assert.match(html, /data-ribbon-panel="tabletools" hidden/);
  });

  it('đủ control: tên bảng + 6 checkbox + hàm Total + 4 nút', () => {
    for (const id of ['tblNameInput', 'tblOptHeader', 'tblOptTotals', 'tblOptBandRows',
      'tblOptFirstCol', 'tblOptLastCol', 'tblOptFilter', 'tblTotalFn',
      'btnTblStyles', 'btnTblResize', 'btnTblConvert', 'btnTblDelete']) {
      assert.ok(html.includes(`id="${id}"`), 'thiếu ' + id);
    }
    for (const fn of ['sum', 'average', 'count', 'countNums', 'max', 'min', 'product', 'stdDev', 'var']) {
      assert.ok(html.includes(`value="${fn}"`), 'thiếu hàm Total ' + fn);
    }
  });

  it('icon nút là SVG đơn sắc currentColor (không emoji)', () => {
    const panel = html.slice(html.indexOf('data-ribbon-panel="tabletools"'));
    const btns = panel.slice(0, panel.indexOf('</div>\n  </div>'));
    assert.ok(btns.includes('stroke="currentColor"') || btns.includes('fill="currentColor"'));
    assert.doesNotMatch(btns, /[\u{1F300}-\u{1FAFF}]/u, 'không emoji trong panel');
  });
});

describe('P11 · CSS', () => {
  it('class ribbon input/check + style-item.active', () => {
    for (const cls of ['.rg-text-field', '.rg-input', '.rg-row-checks', '.rg-check', '.tbl-dlg']) {
      assert.ok(css.includes(cls + ' ') || css.includes(cls + '.') || css.includes(cls + '{') || css.includes(cls + '\n'), 'thiếu CSS ' + cls);
    }
    assert.match(css, /\.style-item\.active\s*\{/);
    assert.match(css, /\.rg-check input\[type=checkbox\]\s*\{\s*accent-color:\s*var\(--accent-green\)/);
  });
});

describe('P11 · sheet.tables.js', () => {
  it('export Create Table + gán đủ H hook', () => {
    assert.match(tables, /export function openCreateTableDialog/);
    for (const h of ['syncTableTools', 'tableDecorFor', 'tableAfterEdit', 'shiftTables', 'openCreateTable']) {
      assert.ok(tables.includes(`H.${h} = `), 'thiếu H.' + h);
    }
    assert.match(tables, /H\.shiftTables = shiftTablesForSheet/);
  });

  it('decor: header/totals/banding chèn trước formatStyle', () => {
    assert.match(tables, /function tableDecorFor/);
    assert.match(tables, /st\.head\.bg/);
    assert.match(tables, /showRowStripes && \(r - p\.body\.r1\) % 2 === 1/);
    assert.match(tables, /showFirstColumn && c === p\.all\.c1/);
    assert.match(render, /const tblCss = H\.tableDecorFor\?\.\(s, r, c\) \|\| ""/);
    assert.match(render, /\$\{tblCss\}\$\{styleExtra\}/, 'tblCss đứng TRƯỚC styleExtra (format tay thắng)');
  });

  it('Total Row: SUBTOTAL + escape tên cột + nhãn Total', () => {
    assert.match(tables, /const TOTAL_FN_CODE = \{/);
    assert.match(tables, /sum: 9/);
    assert.match(tables, /"=SUBTOTAL\(" \+ TOTAL_FN_CODE\[col\.fn\]/);
    assert.match(tables, /function escapeColumnName/);
    assert.match(tables, /setCellAt\(s\.cells, r, p\.all\.c1, "Total"\)/);
  });

  it('auto-expand sau sửa ô: dưới (không totals) + phải', () => {
    assert.match(tables, /function tableAfterEdit/);
    assert.match(tables, /!p\.totals && r === p\.all\.r2 \+ 1/);
    assert.match(tables, /c === p\.all\.c2 \+ 1/);
    assert.match(tables, /syncTableColumnNames\(s, t\)/, 'sửa header → đồng bộ tên cột');
    assert.match(edit, /H\.tableAfterEdit\?\.\(s, r, c, value\)/);
  });

  it('Convert to Range: nở ref bảng này về A1 + bake formats', () => {
    assert.match(tables, /expandStructuredRefs\(v\.slice\(1\), state\.workbook, sh\.name, addr, t\)/);
    assert.match(tables, /bakeTableFormats\(s, t\)/);
    assert.match(tables, /removeTable\(state\.workbook, s\.name, t\.id\)/);
  });

  it('AutoFilter dùng chung: attach/detach theo vùng bảng', () => {
    assert.match(tables, /function attachAutoFilter/);
    assert.match(tables, /function detachAutoFilter/);
    assert.match(tables, /tableAutoFilterRange\(t\)/);
  });

  it('tab ctx nhường chart/ảnh + ẩn khi ra ngoài bảng', () => {
    assert.match(tables, /!state\.selectedChartId && !state\.selectedPictureId/);
    assert.match(tables, /showContextualTab\("tabletools"\)/);
    assert.match(tables, /hideContextualTab\("tabletools"\)/);
  });
});

describe('P11 · wiring', () => {
  it('sheet.js import side-effect', () => {
    assert.match(sheetJs, /import "\.\/sheet\.tables\.js"/);
  });

  it('render gọi H.syncTableTools', () => {
    assert.match(render, /H\.syncTableTools\?\.\(s\)/);
  });

  it('Ctrl+T mở dialog + guard khi dialog đang mở', () => {
    assert.match(keyboard, /import \{ openCreateTableDialog \} from "\.\/sheet\.tables\.js"/);
    assert.match(keyboard, /k === "t" && !shift/);
    assert.match(keyboard, /openCreateTableDialog\(\)/);
    assert.match(keyboard, /document\.querySelector\("\.tbl-dlg"\)/);
  });

  it('layout shift bảng khi chèn/xóa hàng·cột (4 chỗ)', () => {
    assert.match(layout, /import \{ H \} from "\.\/sheet\.hooks\.js"/);
    const calls = (layout.match(/H\.shiftTables\?\.\(s, "(row|col)", (at|r1|c1), (-?count)\)/g) || []);
    assert.equal(calls.length, 4, 'phải 4 lời gọi shiftTables, hiện ' + calls.length);
    assert.ok(calls.some((c) => c.includes('"row", at, count)')));
    assert.ok(calls.some((c) => c.includes('"row", r1, -count)')));
    assert.ok(calls.some((c) => c.includes('"col", at, count)')));
    assert.ok(calls.some((c) => c.includes('"col", c1, -count)')));
  });

  it('help: Ctrl+T + tham chiếu có cấu trúc', () => {
    assert.match(help, /Ctrl<\/kbd>\+<kbd>T<\/kbd>/);
    assert.match(help, /Table1\[Cột\]/);
  });
});