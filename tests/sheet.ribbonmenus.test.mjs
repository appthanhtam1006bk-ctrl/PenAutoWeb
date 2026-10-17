// ============================================================
// Sheet IDE — P2e: Number format + Insert/Delete Cells dropdown (v3.82.0).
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

const html = read('sheet.html');
const core = read('sheet.core.js');
const datatools = read('sheet.datatools.js');
const layout = read('sheet.layout.js');
const interaction = read('sheet.interaction.js');

describe('P2e · Number format dropdown', () => {
  it('HTML có select numFormat + nút tiền tệ (không disabled)', () => {
    assert.match(html, /id="numFormat"/);
    assert.match(html, /id="btnCurrency"/);
    for (const v of ['general', 'number', 'currency', 'percent', 'comma']) {
      assert.match(html, new RegExp('value="' + v + '"'));
    }
    assert.doesNotMatch(html, /Định dạng số — chưa hỗ trợ/);
  });

  it('core: hiển thị percent / comma / currency', () => {
    assert.match(core, /function formatGrouped/);
    assert.match(core, /fmt\.currency/);
    assert.match(core, /fmt\.percent/);
    assert.match(core, /fmt\.comma/);
    assert.match(core, /toLocaleString\("vi-VN"/);
  });

  it('datatools: preset + wiring; layout đồng bộ select', () => {
    assert.match(datatools, /function applyNumberFormatPreset\(kind\)/);
    assert.match(datatools, /applyNumberFormatPreset,?/);
    assert.match(datatools, /numFormatSelect\.addEventListener\("change"/);
    assert.match(datatools, /btnCurrency/);
    assert.match(layout, /nfSel\.value = fmt\?\.currency/);
  });
});

describe('P2e · Insert/Delete Cells dropdown', () => {
  it('HTML có split Chèn/Xóa ô', () => {
    assert.match(html, /id="insertCellsSplit"/);
    assert.match(html, /id="btnInsertCellsDropdown"/);
    assert.match(html, /id="deleteCellsSplit"/);
    assert.match(html, /id="btnDeleteCellsDropdown"/);
  });

  it('menu + cmd nối các handler sẵn có', () => {
    assert.match(interaction, /function openInsertCellsMenu\(anchor\)/);
    assert.match(interaction, /function openDeleteCellsMenu\(anchor\)/);
    for (const cmd of ['insCellsRight', 'insCellsDown', 'insRowAbove', 'insRowBelow', 'insColLeft', 'insColRight', 'delCellsLeft', 'delCellsUp', 'delRows', 'delCols']) {
      assert.ok(interaction.includes('cmd: "' + cmd + '"'), 'thiếu ' + cmd);
    }
  });
});

// ─── Runtime: applyNumberFormat ──────────────────────────────
installDom();
if (globalThis.window) {
  globalThis.window.addEventListener = () => {};
  globalThis.window.removeEventListener = () => {};
}
const { applyNumberFormat } = await import('../src/ui/sheet.core.js');

describe('P2e · applyNumberFormat', () => {
  it('comma/percent/currency', () => {
    assert.equal(applyNumberFormat(1500000, { comma: true, decimals: 0 }), '1.500.000');
    assert.equal(applyNumberFormat(0.5, { percent: true, decimals: 0 }), '50%');
    assert.equal(applyNumberFormat(1500000, { currency: '₫', comma: true, decimals: 0 }), '1.500.000 ₫');
  });

  it('decimals không comma giữ như cũ', () => {
    assert.equal(applyNumberFormat(1.5, { decimals: 2 }), '1.50');
    assert.equal(applyNumberFormat(7, null), '7');
  });
});
