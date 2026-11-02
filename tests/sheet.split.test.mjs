// ============================================================
// Sheet IDE — P18: Split view 4 pane (v3.102.0).
// computeSplit thuần + setSplit/setFreeze loại trừ + UI wiring.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  createWorkbook,
  normalizeWorkbook,
  setFreeze,
  getActiveSheet
} from '../src/core/table/workbook.js';

// ── DOM stub tối thiểu: sheet.split.js kéo theo sheet.core/history/
//    render (history import render), toàn bộ wiring module-level
//    chỉ cần element giả có addEventListener/style/classList. ──
const el = () => ({
  style: {},
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  addEventListener() {}, removeEventListener() {},
  querySelector: () => null, querySelectorAll: () => [],
  appendChild() {}, insertAdjacentHTML() {},
  set innerHTML(v) {}, get innerHTML() { return ''; },
  hidden: false, dataset: {},
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 800, right: 1000, bottom: 800 }),
  scrollLeft: 0, scrollTop: 0, clientWidth: 1000, clientHeight: 800,
  value: '', textContent: ''
});
globalThis.document = {
  addEventListener() {}, getElementById: () => el(), createElement: () => el(),
  querySelector: () => null, querySelectorAll: () => [], body: el(), head: el()
};
globalThis.window = { addEventListener() {} };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });

const { computeSplit, setSplit } = await import('../src/ui/sheet.split.js');

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const CO = [0, 100, 200, 300, 400];
const RO = [0, 30, 60, 90, 120];

describe('P18 · computeSplit thuần', () => {
  it('null khi split 0/0 hoặc thiếu', () => {
    assert.equal(computeSplit({ x: 0, y: 0 }, 1, 1000, 800, CO, RO, 5, 5), null);
    assert.equal(computeSplit(undefined, 1, 1000, 800, CO, RO, 5, 5), null);
    assert.equal(computeSplit({}, 1, 1000, 800, CO, RO, 5, 5), null);
  });

  it('null khi thiếu offset/rows/cols quá nhỏ', () => {
    assert.equal(computeSplit({ x: 100, y: 0 }, 1, 1000, 800, null, RO, 5, 5), null);
    assert.equal(computeSplit({ x: 100, y: 0 }, 1, 1000, 800, CO, null, 5, 5), null);
    assert.equal(computeSplit({ x: 100, y: 0 }, 1, 1000, 800, CO, RO, 1, 5), null);
    assert.equal(computeSplit({ x: 100, y: 0 }, 1, 1000, 800, CO, RO, 5, 1), null);
  });

  it('snap vào biên ô chứa điểm split', () => {
    const sp = computeSplit({ x: 150, y: 75 }, 1, 1000, 800, CO, RO, 5, 5);
    assert.deepEqual(sp, { x: 100, y: 60, splitCol: 1, splitRow: 2 });
  });

  it('clamp MIN_SPLIT 40px rồi snap về biên đầu tiên', () => {
    const sp = computeSplit({ x: 10, y: 10 }, 1, 1000, 800, CO, RO, 5, 5);
    assert.equal(sp.splitCol, 1);
    assert.equal(sp.splitRow, 1);
    assert.equal(sp.x, CO[1]);
    assert.equal(sp.y, RO[1]);
  });

  it('clamp max = client - MIN_SPLIT', () => {
    const sp = computeSplit({ x: 500, y: 500 }, 1, 300, 200, CO, RO, 5, 5);
    assert.equal(sp.x, CO[2]); // rawX clamp 260 → cột 2 (200)
    assert.equal(sp.splitCol, 2);
    assert.ok(sp.y <= 200 - 40 + RO[1]);
  });

  it('zoom: model px nhân zoom trước khi snap', () => {
    const sp = computeSplit({ x: 150, y: 0 }, 2, 1000, 800, CO, RO, 5, 5);
    assert.equal(sp.x, CO[3]); // 300px → cột 3
    assert.equal(sp.splitCol, 3);
    const sp0 = computeSplit({ x: 150, y: 0 }, 0, 1000, 800, CO, RO, 5, 5);
    assert.equal(sp0.splitCol, 1); // zoom 0 → 1
  });

  it('splitCol/splitRow luôn trong [1, cols-1]', () => {
    const sp = computeSplit({ x: 99999, y: 99999 }, 1, 1000, 800, CO, RO, 5, 5);
    assert.equal(sp.splitCol, 3); // findColByX clamp về ô cuối
    assert.equal(sp.splitRow, 3);
    assert.equal(sp.x, CO[3]);
    assert.equal(sp.y, RO[3]);
  });

  it('y=0 (chỉ chia dọc) vẫn snap về biên hàng đầu', () => {
    const sp = computeSplit({ x: 250, y: 0 }, 1, 1000, 800, CO, RO, 5, 5);
    assert.equal(sp.splitRow, 1);
    assert.equal(sp.y, RO[1]);
  });
});

describe('P18 · split ↔ freeze loại trừ', () => {
  it('setSplit gán px + xóa freeze', () => {
    const wb = createWorkbook();
    const s = getActiveSheet(wb);
    setFreeze(s, 2, 1);
    setSplit(s, 200, 100);
    assert.deepEqual(s.split, { x: 200, y: 100 });
    assert.equal(s.freezeRows, 0);
    assert.equal(s.freezeCols, 0);
  });

  it('setSplit clamp giá trị âm/không hợp lệ về 0', () => {
    const wb = createWorkbook();
    const s = getActiveSheet(wb);
    setSplit(s, -5, 'abc');
    assert.deepEqual(s.split, { x: 0, y: 0 });
  });

  it('setFreeze xóa split khi freeze > 0', () => {
    const wb = createWorkbook();
    const s = getActiveSheet(wb);
    setSplit(s, 200, 100);
    setFreeze(s, 2, 0);
    assert.deepEqual(s.split, { x: 0, y: 0 });
    assert.equal(s.freezeRows, 2);
  });

  it('normalizeWorkbook: split mặc định/giữ/ưu tiên freeze', () => {
    let s = normalizeWorkbook({ name: 'A', rows: 10, cols: 5 }).sheets[0];
    assert.deepEqual(s.split, { x: 0, y: 0 });
    s = normalizeWorkbook({ name: 'A', rows: 10, cols: 5, sheets: [{ name: 'A', rows: 10, cols: 5, split: { x: 100, y: 50 } }] }).sheets[0];
    assert.deepEqual(s.split, { x: 100, y: 50 });
    s = normalizeWorkbook({ name: 'A', rows: 10, cols: 5, sheets: [{ name: 'A', rows: 10, cols: 5, split: { x: 100, y: 50 }, freezeRows: 1 }] }).sheets[0];
    assert.deepEqual(s.split, { x: 0, y: 0 });
    s = normalizeWorkbook({ name: 'A', rows: 10, cols: 5, sheets: [{ name: 'A', rows: 10, cols: 5, split: 'x' }] }).sheets[0];
    assert.deepEqual(s.split, { x: 0, y: 0 });
    s = normalizeWorkbook({ name: 'A', rows: 10, cols: 5, sheets: [{ name: 'A', rows: 10, cols: 5, split: { x: -3, y: NaN } }] }).sheets[0];
    assert.deepEqual(s.split, { x: 0, y: 0 });
  });
});

describe('P18 · UI wiring', () => {
  const html = read('sheet.html');
  const css = read('sheet.css');
  const split = read('sheet.split.js');
  const render = read('sheet.render.js');
  const core = read('sheet.core.js');
  const workbook = readFileSync(join(here, '..', 'src', 'core', 'table', 'workbook.js'), 'utf8');
  const charts = read('sheet.charts.js');
  const pictures = read('sheet.pictures.js');

  it('HTML: nút + pane + thanh chia', () => {
    for (const id of ['btnSplit', 'btnRemoveSplit', 'splitTL', 'splitTR', 'splitBL', 'splitBarV', 'splitBarH']) {
      assert.ok(html.includes(`id="${id}"`), 'thiếu ' + id);
    }
  });

  it('render.js: margin BR pane + opts freeze ảo + pane/bar', () => {
    assert.match(render, /gridScroll\.style\.marginLeft = sp \? sp\.x \+ "px" : ""/);
    assert.match(render, /gridScroll\.style\.marginTop = sp \? sp\.y \+ "px" : ""/);
    assert.match(render, /\{ freezeCols: sp\.splitCol \}/, 'header cột dùng freeze ảo');
    assert.match(render, /\{ freezeRows: sp\.splitRow \}/, 'header hàng dùng freeze ảo');
    assert.match(render, /renderR1: sp\.splitRow, renderC1: sp\.splitCol/, 'BR pane cắt vùng render');
    assert.match(render, /if \(sp\) renderSplitPanes\(s, colOffsets, rowOffsets, sp\)/);
    assert.match(render, /else clearSplitPanes\(\)/);
    assert.match(render, /H\.renderPaneCharts\?\.\(el, p\.offX, p\.offY\)/);
    assert.match(render, /H\.renderPanePictures\?\.\(el, p\.offX, p\.offY\)/);
  });

  it('split.js: không import render.js/history.js — qua H hooks', () => {
    assert.ok(!split.includes('./sheet.render.js'), 'split.js không được import render.js');
    assert.ok(!split.includes('./sheet.history.js'), 'split.js không được import history.js');
    assert.match(split, /H\.renderAll\?\.\(\)/, 'gọi vẽ lại qua hook');
    assert.match(split, /H\.pushHistory\?\.\("Chia khung nhìn"\)/);
    assert.match(split, /H\.pushHistory\?\.\("Bỏ chia khung nhìn"\)/);
    assert.match(split, /H\.markDirty\?\.\(\)/);
    assert.match(split, /addEventListener\("dblclick"[^]*removeSplit\(\)/, 'dblclick bỏ split');
    assert.match(split, /setSplit\(s, axis === "x" \? raw \/ zoom : curX, axis === "y" \? raw \/ zoom : curY\)/);
  });

  it('sheet.js import side-effect + hook renderAll/history', () => {
    assert.match(read('sheet.js'), /import "\.\/sheet\.split\.js"/);
    assert.match(read('sheet.js'), /renderAll: render/);
    assert.match(read('sheet.js'), /markDirty, pushHistory/, 'đăng ký hook history cho split');
  });

  it('core.js ensureSizes khởi tạo split + workbook normalize + setFreeze', () => {
    assert.match(core, /Array\.isArray\(sheet\.split\)\) sheet\.split = \{ x: 0, y: 0 \}/);
    assert.match(workbook, /if \(!s\.split \|\| typeof s\.split !== "object" \|\| Array\.isArray\(s\.split\)\) s\.split = \{ x: 0, y: 0 \}/);
    assert.match(workbook, /if \(sheet\.freezeRows > 0 \|\| sheet\.freezeCols > 0\) sheet\.split = \{ x: 0, y: 0 \}/);
  });

  it('charts/pictures: bản sao pane + hook', () => {
    assert.match(charts, /export function renderPaneCharts\(paneEl, offX, offY\)/);
    assert.match(charts, /H\.renderPaneCharts = renderPaneCharts/);
    assert.match(pictures, /export function renderPanePictures\(paneEl, offX, offY\)/);
    assert.match(pictures, /H\.renderPanePictures = renderPanePictures/);
  });

  it('CSS: pane/bar/objs + layering pointer-events', () => {
    assert.match(css, /\.split-pane\s*\{/);
    assert.match(css, /\.split-bar\s*\{/);
    assert.match(css, /\.split-objs\s*\{[^}]*pointer-events:\s*none/);
    assert.match(css, /\.split-pane \.split-objs \.chart-box[^}]*pointer-events:\s*auto/);
    assert.match(css, /\.split-pane \.split-objs \.picture-box[^}]*pointer-events:\s*auto/);
  });
});
