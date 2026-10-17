// ============================================================
// Sheet IDE — P7c KeyTips cấp tab (v3.68.0): Alt → badge → mở tab.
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
const css = read('sheet.css');
const sheetJs = read('sheet.js');
const help = read('sheet.help.js');
const src = read('sheet.keytips.js');

describe('P7c · KeyTips — cấu trúc', () => {
  it('mọi tab có KeyTip duy nhất', () => {
    const mapBlock = src.slice(src.indexOf('const KEYTIPS'), src.indexOf('};', src.indexOf('const KEYTIPS')));
    const letters = [...mapBlock.matchAll(/(\w+): "(\w)"/g)].map((m) => m[2]);
    assert.equal(letters.length, 10);
    assert.equal(new Set(letters).size, 10, 'KeyTip bị trùng');
    for (const tab of ['home', 'insert', 'pagelayout', 'formulas', 'data', 'review', 'view', 'help', 'penautoweb']) {
      assert.ok(mapBlock.includes(`${tab}: `), 'thiếu KeyTip tab ' + tab);
      assert.match(html, new RegExp(`data-ribbon-tab="${tab}"`));
    }
  });

  it('CSS badge vàng kiểu Excel + trạng thái bật', () => {
    assert.match(css, /\.keytip-badge\s*\{[^}]*position:\s*absolute/);
    assert.match(css, /\.keytip-badge\s*\{[^}]*background:\s*#f2c80f/);
    assert.match(css, /body\.keytips-on \.ribbon-tab/);
  });

  it('module nối bàn phím + sheet.js nạp + Help có Alt', () => {
    assert.match(src, /keydown/);
    assert.match(src, /e\.key === "Alt"/);
    assert.match(src, /export function activateKeytip/);
    assert.match(sheetJs, /import "\.\/sheet\.keytips\.js"/);
    assert.match(help, /<kbd>Alt<\/kbd>/);
  });

  it('KeyTips cấp 2 lấy từ Command Registry', () => {
    assert.match(src, /function showCommandKeytips/);
    assert.match(src, /getTabCommands\(tabId\)/);
    assert.match(src, /runCommand\(cmd\.id\)/);
    assert.match(src, /keytip-badge keytip-cmd/);
    assert.match(css, /\.keytip-badge\.keytip-cmd/);
    assert.match(css, /body\.keytips-on \.rg-btn\s*\{\s*position:\s*relative/);
  });

  it('KeyTips cấp 2 cho tab tĩnh: id tồn tại, chữ cái duy nhất', () => {
    for (const tab of ['home', 'insert', 'pagelayout', 'formulas', 'review', 'view', 'help']) {
      const map = STATIC_KEYTIPS[tab];
      assert.ok(map && Object.keys(map).length > 0, 'thiếu map ' + tab);
      const keys = Object.values(map);
      assert.equal(new Set(keys).size, keys.length, 'trùng keytip trong ' + tab);
      for (const id of Object.keys(map)) {
        assert.ok(html.includes(`id="${id}"`), `thiếu nút ${id} (${tab})`);
      }
    }
    assert.match(src, /STATIC_KEYTIPS\[tabId\]/);
    assert.match(src, /cmd\.staticBtn/);
  });
});

// ─── Runtime (DOM stub) ──────────────────────────────────────
installDom();
const { activateKeytip, hideKeytips, isKeytipsVisible, keytipFor, showKeytips, STATIC_KEYTIPS } =
  await import('../src/ui/sheet.keytips.js');

describe('P7c · KeyTips — runtime', () => {
  it('keytipFor trả đúng chữ cái / rỗng', () => {
    assert.equal(keytipFor('data'), 'A');
    assert.equal(keytipFor('home'), 'H');
    assert.equal(keytipFor('khong-co'), '');
  });

  it('show/hide đổi trạng thái, không ném', () => {
    hideKeytips();
    assert.equal(isKeytipsVisible(), false);
    showKeytips();
    assert.equal(isKeytipsVisible(), true);
    showKeytips();
    assert.equal(isKeytipsVisible(), true);
    hideKeytips();
    assert.equal(isKeytipsVisible(), false);
  });

  it('activateKeytip không có tab → false, không ném', () => {
    assert.equal(activateKeytip('A'), false);
    assert.equal(activateKeytip(''), false);
  });
});
