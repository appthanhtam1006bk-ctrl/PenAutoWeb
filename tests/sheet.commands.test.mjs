// ============================================================
// Sheet IDE — P7 Command Registry + Data/PenAutoWeb tab (v3.62.0).
// Module thuần (không DOM) → test trực tiếp bằng Node.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  COMMAND_ICONS,
  commandButtonHtml,
  getCommand,
  getTabCommands,
  groupTabCommands,
  registerCommand,
  renderTab,
  runCommand,
  setCommandContext
} from '../src/ui/sheet.commands.js';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, '..', 'src', 'ui', 'sheet.html'), 'utf8');
const sheetJs = readFileSync(join(here, '..', 'src', 'ui', 'sheet.js'), 'utf8');

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

describe('Command Registry · dữ liệu', () => {
  it('Data có 3 nhóm Excel 2021, đúng thứ tự', () => {
    const groups = groupTabCommands('data');
    assert.deepEqual(groups.map((g) => g.group), [
      'Nhập dữ liệu', 'Sắp xếp & lọc', 'Công cụ dữ liệu'
    ]);
  });

  it('Data: 7 lệnh, order tăng dần, KHÔNG còn Export', () => {
    const cmds = getTabCommands('data');
    assert.equal(cmds.length, 7);
    const orders = cmds.map((c) => c.order);
    assert.deepEqual(orders, [...orders].sort((a, b) => a - b));
    assert.ok(cmds.every((c) => !/export/i.test(c.id)), 'Export phải nằm ở File/Backstage');
    for (const id of [
      'data.import', 'data.sort', 'data.filter', 'data.textToCols',
      'data.removeDupes', 'data.validation', 'data.flashFill'
    ]) {
      assert.ok(getCommand(id), 'thiếu ' + id);
    }
  });

  it('PenAutoWeb có nhóm Kịch bản + Trợ giúp', () => {
    const groups = groupTabCommands('penautoweb');
    assert.deepEqual(groups.map((g) => g.group), ['Kịch bản', 'Trợ giúp']);
    const ids = getTabCommands('penautoweb').map((c) => c.id);
    assert.deepEqual(ids, [
      'pw.save', 'pw.reload', 'pw.revert',
      'pw.info', 'pw.help', 'pw.shortcuts'
    ]);
  });

  it('mọi lệnh đủ metadata; icon SVG currentColor, không emoji', () => {
    for (const tab of ['data', 'penautoweb']) {
      for (const c of getTabCommands(tab)) {
        assert.ok(c.id && c.label, 'thiếu id/label');
        assert.ok(c.excelTab === tab);
        assert.ok(c.excelGroup);
        assert.equal(typeof c.order, 'number');
        assert.match(c.icon, /^<svg[\s\S]*currentColor[\s\S]*<\/svg>$/, 'icon phải SVG currentColor: ' + c.id);
        assert.doesNotMatch(c.icon, EMOJI, 'icon còn emoji: ' + c.id);
        assert.equal(typeof c.handler, 'function');
      }
    }
  });

  it('bộ icon dùng chung đều SVG', () => {
    for (const [k, v] of Object.entries(COMMAND_ICONS)) {
      assert.match(v, /^<svg/, 'icon ' + k);
      assert.match(v, /currentColor/, 'icon ' + k);
    }
  });
});

describe('Command Registry · API', () => {
  it('id trùng → ném lỗi', () => {
    registerCommand({ id: 'test.dup', label: 'A' });
    assert.throws(() => registerCommand({ id: 'test.dup', label: 'B' }), /trùng id/);
  });

  it('id rỗng → ném lỗi', () => {
    assert.throws(() => registerCommand({ id: '' }), /cần id/);
  });

  it('runCommand gọi handler; lệnh lạ trả false', () => {
    let hit = 0;
    registerCommand({
      id: 'test.run', label: 'Run', excelTab: 'test',
      excelGroup: 'G', order: 1, handler: () => { hit += 1; }
    });
    assert.equal(runCommand('test.run'), true);
    assert.equal(hit, 1);
    assert.equal(runCommand('khong.ton.tai'), false);
  });

  it('setCommandContext: lệnh Data gọi đúng nút', () => {
    let clicked = null;
    setCommandContext({
      $: (id) => ({ click: () => { clicked = id; } })
    });
    assert.equal(runCommand('data.filter'), true);
    assert.equal(clicked, 'btnFilter');
    assert.equal(runCommand('data.flashFill'), true);
  });

  it('renderTab dựng nhóm + nút từ registry', () => {
    const box = { innerHTML: '', querySelectorAll: () => [] };
    const groups = renderTab(box, 'data');
    assert.equal(groups.length, 3);
    assert.match(box.innerHTML, /data-cmd="data\.sort"/);
    assert.match(box.innerHTML, /class="rg-label">Sắp xếp &amp; lọc</);
    assert.match(box.innerHTML, /class="rg-btn rg-btn-stack"/);
    assert.deepEqual(renderTab(null, 'data'), []);
  });

  it('commandButtonHtml: title có shortcut, nhãn được escape', () => {
    const out = commandButtonHtml({
      id: 'x', label: 'A & B', icon: '<svg/>', shortcut: 'Ctrl+X'
    });
    assert.match(out, /title="A &amp; B \(Ctrl\+X\)"/);
    assert.match(out, /data-cmd="x"/);
  });
});

describe('P7 · taxonomy trong HTML', () => {
  it('Data tab là container rỗng (render từ registry)', () => {
    assert.match(html, /data-ribbon-panel="data" id="dataRibbon" hidden><\/div>/);
    assert.doesNotMatch(html, /id="btnExportXLSX"[^>]*title="Export workbook/);
  });

  it('tab PenAutoWeb đứng sau Help', () => {
    const help = html.indexOf('data-ribbon-tab="help"');
    const pw = html.indexOf('data-ribbon-tab="penautoweb"');
    assert.ok(help > 0 && pw > help, 'PenAutoWeb phải sau Help');
    assert.match(html, /data-ribbon-panel="penautoweb" id="pwRibbon"/);
  });

  it('Import/Export chuyển vào command targets ẩn (Backstage vẫn dùng)', () => {
    const hidden = html.slice(html.indexOf('id="hiddenCmdTargets"'));
    for (const id of ['btnImportXLSX', 'btnExportXLSX', 'btnExportCSV', 'btnExportTSV']) {
      assert.ok(hidden.includes(`id="${id}"`), 'thiếu target ' + id);
    }
  });

  it('sheet.js tiêm context + render 2 tab', () => {
    assert.match(sheetJs, /setCommandContext\(\{ \$, doFlashFill, openHelp, openBackstage \}\)/);
    assert.match(sheetJs, /renderTab\(\$\("dataRibbon"\), "data"\)/);
    assert.match(sheetJs, /renderTab\(\$\("pwRibbon"\), "penautoweb"\)/);
  });
});
