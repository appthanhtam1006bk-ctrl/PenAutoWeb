// ============================================================
// Sheet IDE — P7e: menu chuột phải ô từ registry (v3.73.0).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const menus = read('sheet.menus.js');
const interaction = read('sheet.interaction.js');

describe('P7e · cell context menu registry', () => {
  it('menus.js đăng ký "cell" + export builder', () => {
    assert.match(menus, /registerMenu\("cell"/);
    assert.match(menus, /function buildCellContextItems\(\)/);
    assert.match(menus, /export \{ buildCellContextItems, CTX_ICONS \}/);
  });

  it('icon menu đều SVG (không emoji)', () => {
    assert.match(menus, /const CTX_ICONS = \(\(\) => \{/);
    assert.match(menus, /currentColor/);
    assert.doesNotMatch(menus, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    assert.doesNotMatch(menus, /icon: "[^"]*[✏📑📐🧹🗑📥📤🖨👁🔽]/u);
  });

  it('interaction dùng registry, không còn định nghĩa cũ', () => {
    assert.doesNotMatch(interaction, /function buildCellContextItems/);
    assert.doesNotMatch(interaction, /const CTX_ICONS/);
    assert.match(interaction, /buildMenu\("cell"\)/);
    assert.match(interaction, /import "\.\/sheet\.menus\.js"/);
  });

  it('giữ taxonomy Excel: Clipboard → Insert/Delete → Filter/Sort → Format', () => {
    const arr = menus.slice(menus.lastIndexOf('return ['));
    const order = ['Cắt', 'Sao chép', 'Dán đặc biệt', 'Chèn', 'Xóa', 'Lọc', 'Sắp xếp', 'Định dạng ô'];
    let last = -1;
    for (const label of order) {
      const i = arr.indexOf(`label: "${label}`);
      assert.ok(i > last, 'sai thứ tự/nhãn: ' + label);
      last = i;
    }
  });
});
