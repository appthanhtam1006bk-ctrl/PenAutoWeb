// ============================================================
// Sheet IDE — P6 Status bar (v3.64.0): mode · AutoCalculate · zoom SVG.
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
const statusbar = read('sheet.statusbar.js');
const interaction = read('sheet.interaction.js');
const bar = html.slice(html.indexOf('<footer class="statusbar">'), html.indexOf('</footer>'));

describe('P6 · Status bar — cấu trúc', () => {
  it('có view shortcuts + zoom + AutoCalculate', () => {
    for (const id of [
      'sbViewNormal', 'sbViewPageLayout', 'sbViewPageBreak',
      'sbZoomOut', 'zoomRange', 'sbZoomIn', 'zoomLabel',
      'sbStats', 'sbText'
    ]) {
      assert.ok(html.includes(`id="${id}"`), 'thiếu ' + id);
    }
    assert.match(bar, /class="sb-view active"/, 'Normal phải active');
    assert.equal((bar.match(/<svg /g) || []).length, 5, 'phải có 5 icon SVG');
    assert.doesNotMatch(bar, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, 'status bar còn emoji');
  });

  it('zoom không còn được chèn động bằng emoji', () => {
    assert.doesNotMatch(interaction, /rg\.id = "zoomRange"/);
    assert.doesNotMatch(interaction, /🔍/);
    assert.match(statusbar, /paw:sheet\.zoom/);
  });

  it('CSS đủ cho zoom + menu AutoCalculate + view active', () => {
    assert.match(css, /\.sb-zoom-range\s*\{/);
    assert.match(css, /\.sb-view\.active\s*\{/);
    assert.match(css, /\.sb-menu\s*\{[^}]*position:\s*fixed/);
    assert.match(css, /\.sb-menu-item\s*\{/);
    assert.match(css, /\.sb-stats\s*\{[^}]*cursor:\s*context-menu/);
  });

  it('statusbar.js: mode Nhập · AutoCalculate · lưu cấu hình', () => {
    assert.match(statusbar, /txt\.textContent = "Nhập"/);
    assert.match(statusbar, /paw:sheet\.autocalc/);
    assert.match(statusbar, /contextmenu/);
    assert.match(statusbar, /export \{[^}]*formatStats/m);
    for (const k of ['avg', 'count', 'sum', 'min', 'max']) {
      assert.ok(statusbar.includes(`key: "${k}"`), 'thiếu thống kê ' + k);
    }
  });
});

// ─── Runtime: formatStats (pure) ─────────────────────────────
installDom();
if (globalThis.window) {
  globalThis.window.addEventListener = () => {};
  globalThis.window.removeEventListener = () => {};
}
const { formatStats } = await import('../src/ui/sheet.statusbar.js');

describe('P6 · AutoCalculate — formatStats', () => {
  const stats = { sum: 6, numCount: 2, min: 1, max: 5, filled: 3 };
  const all = { avg: true, count: true, sum: true, min: true, max: true };

  it('mặc định: Trung bình · Đếm · Tổng', () => {
    assert.equal(
      formatStats(stats, { avg: true, count: true, sum: true, min: false, max: false }),
      'Trung bình: 3  ·  Đếm: 3  ·  Tổng: 6'
    );
  });

  it('bật min/max', () => {
    assert.equal(
      formatStats(stats, all),
      'Trung bình: 3  ·  Đếm: 3  ·  Tổng: 6  ·  Nhỏ nhất: 1  ·  Lớn nhất: 5'
    );
  });

  it('tắt hết → chuỗi rỗng', () => {
    assert.equal(formatStats(stats, {}), '');
  });

  it('chỉ có text: chỉ hiện Đếm (nếu bật)', () => {
    assert.equal(
      formatStats({ sum: 0, numCount: 0, min: Infinity, max: -Infinity, filled: 2 },
        { avg: true, count: true, sum: true, min: true, max: true }),
      'Đếm: 2'
    );
  });

  it('số thập phân rút gọn tối đa 2 chữ số', () => {
    assert.equal(
      formatStats({ sum: 3, numCount: 2, min: 1, max: 3, filled: 2 }, { avg: true, sum: false, count: false }),
      'Trung bình: 1.5'
    );
  });
});
