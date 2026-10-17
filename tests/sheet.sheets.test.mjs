// ============================================================
// Sheet IDE — P5b: ẩn/hiện · di chuyển/sao chép sheet (v3.71.0).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  addSheet,
  copySheet,
  createWorkbook,
  getVisibleSheets,
  moveSheet,
  normalizeWorkbook,
  setSheetHidden
} from '../src/core/table/workbook.js';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const html = read('sheet.html');
const css = read('sheet.css');
const layout = read('sheet.layout.js');
const interaction = read('sheet.interaction.js');
const sheets = read('sheet.sheets.js');
const sheetJs = read('sheet.js');

function wb3() {
  const wb = createWorkbook();
  wb.sheets[0].name = 'S1';
  wb.activeSheet = 'S1';
  addSheet(wb, 'S2');
  addSheet(wb, 'S3');
  return wb;
}

describe('P5b · workbook APIs', () => {
  it('createSheet có hidden=false; normalize giữ hidden', () => {
    const wb = createWorkbook();
    assert.equal(wb.sheets[0].hidden, false);
    const n = normalizeWorkbook({
      activeSheet: 'S1',
      sheets: [{ name: 'S1', hidden: true }]
    });
    assert.equal(n.sheets[0].hidden, true);
  });

  it('ẩn sheet: chuyển active, không cho ẩn sheet cuối', () => {
    const wb = wb3();
    wb.activeSheet = 'S2';
    setSheetHidden(wb, 'S2', true);
    assert.equal(wb.sheets.find((s) => s.name === 'S2').hidden, true);
    assert.notEqual(wb.activeSheet, 'S2');
    assert.equal(getVisibleSheets(wb).length, 2);
    setSheetHidden(wb, 'S1', true);
    assert.throws(() => setSheetHidden(wb, 'S3', true), /cuối cùng/);
  });

  it('active đang ẩn trong dữ liệu cũ → normalize chọn sheet hiện', () => {
    const wb = normalizeWorkbook({
      activeSheet: 'A',
      sheets: [{ name: 'A', hidden: true }, { name: 'B' }]
    });
    assert.equal(wb.activeSheet, 'B');
  });

  it('moveSheet: chèn trước sheet chỉ định', () => {
    const wb = wb3();
    moveSheet(wb, 'S3', 'S1');
    assert.deepEqual(wb.sheets.map((s) => s.name), ['S3', 'S1', 'S2']);
    moveSheet(wb, 'S3', null);
    assert.deepEqual(wb.sheets.map((s) => s.name), ['S1', 'S2', 'S3']);
  });

  it('copySheet: deep clone, tên duy nhất, chèn đúng vị trí', () => {
    const wb = wb3();
    wb.sheets[0].cells = { A1: 'x' };
    const c = copySheet(wb, 'S1', 'S2');
    assert.equal(c.name, 'S1 (2)');
    assert.equal(c.cells.A1, 'x');
    c.cells.A1 = 'y';
    assert.equal(wb.sheets.find((s) => s.name === 'S1').cells.A1, 'x');
    assert.deepEqual(wb.sheets.map((s) => s.name), ['S1', 'S1 (2)', 'S2', 'S3']);
    assert.equal(wb.activeSheet, 'S1 (2)');
  });
});

describe('P5b · UI', () => {
  it('thanh tab bỏ sheet ẩn + chặn chuyển tới sheet ẩn', () => {
    assert.match(layout, /state\.workbook\.sheets\.filter\(x => !x\.hidden\)/);
    assert.match(layout, /if \(!target \|\| target\.hidden\) return;/);
  });

  it('có dialog Hiện sheet + Di chuyển/Sao chép', () => {
    for (const id of ['unhideDialog', 'unhideList', 'unhideApply', 'moveCopyDialog', 'mcBefore', 'mcCopy', 'mcApply']) {
      assert.ok(html.includes(`id="${id}"`), 'thiếu ' + id);
    }
    assert.match(css, /#unhideList[\s\S]{0,200}#mcBefore/);
  });

  it('context menu (registry) có Ẩn · Hiện · Di chuyển/Sao chép + handler', () => {
    assert.match(sheets, /label: "Ẩn", cmd: "hideSheet"/);
    assert.match(sheets, /label: "Hiện…", cmd: "unhideSheet"/);
    assert.match(sheets, /label: "Di chuyển hoặc sao chép…", cmd: "moveCopy"/);
    assert.match(interaction, /case "hideSheet": hideSheet/);
    assert.match(interaction, /case "unhideSheet": openUnhideDialog\(\)/);
    assert.match(interaction, /case "moveCopy": openMoveCopyDialog/);
    assert.match(interaction, /buildMenu\("sheetTab", \{ name \}\)/);
  });

  it('sheets.js có API + sheet.js nạp', () => {
    for (const fn of ['hideSheet', 'openUnhideDialog', 'openMoveCopyDialog']) {
      assert.match(sheets, new RegExp('export function ' + fn));
    }
    assert.match(sheets, /setSheetHidden/);
    assert.match(sheets, /copySheet/);
    assert.match(sheets, /moveSheet/);
    assert.match(sheetJs, /import "\.\/sheet\.sheets\.js"/);
  });
});
