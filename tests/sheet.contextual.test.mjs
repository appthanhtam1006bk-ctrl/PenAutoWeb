// ============================================================
// Sheet IDE — P17: Contextual tabs Biểu đồ/Ảnh (v3.102.0).
// Tab ẩn hiện theo đối tượng chọn + đổi loại/vùng dữ liệu/đổi ảnh.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  createWorkbook,
  normalizeWorkbook
} from '../src/core/table/workbook.js';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const html = read('sheet.html');
const css = read('sheet.css');
const ribbon = read('sheet.ribbon.js');
const contextual = read('sheet.contextual.js');
const charts = read('sheet.charts.js');
const pictures = read('sheet.pictures.js');

describe('P17 · HTML: tab + panel + dialog', () => {
  it('3 contextual tab ẩn mặc định + 3 panel', () => {
    assert.match(html, /class="ribbon-tab ribbon-tab-ctx" data-ribbon-tab="charttools" hidden>Biểu đồ</);
    assert.match(html, /class="ribbon-tab ribbon-tab-ctx" data-ribbon-tab="picturetools" hidden>Ảnh</);
    assert.match(html, /class="ribbon-tab ribbon-tab-ctx" data-ribbon-tab="tabletools" hidden>Bảng</);
    assert.match(html, /data-ribbon-panel="charttools" hidden/, 'thiếu panel charttools');
    assert.match(html, /data-ribbon-panel="picturetools" hidden/, 'thiếu panel picturetools');
    assert.match(html, /data-ribbon-panel="tabletools" hidden/, 'thiếu panel tabletools');
    // 8 tab thường giữ nguyên (regex cũ không tính ribbon-tab-ctx)
    const n = (html.match(/class="ribbon-tab(?: active)?"/g) || []).length;
    assert.equal(n, 8, `phải vẫn là 8 ribbon-tab thường, hiện ${n}`);
  });

  it('nút Chart Tools: đổi loại/vùng dữ liệu/xóa + dropdown 4 loại', () => {
    for (const id of ['btnChartType', 'btnChartRange', 'btnChartDelete']) {
      assert.ok(html.includes(`id="${id}"`), 'thiếu ' + id);
    }
    assert.match(html, /id="chartTypeDropdown"/, 'thiếu dropdown đổi loại');
    for (const t of ['column', 'bar', 'line', 'pie']) {
      assert.ok((html.match(new RegExp(`data-type="${t}"`, 'g')) || []).length >= 2, `thiếu loại ${t} (gallery + dropdown)`);
    }
  });

  it('nút Picture Tools: đổi ảnh/kích thước gốc/xóa', () => {
    for (const id of ['btnPicChange', 'btnPicReset', 'btnPicDelete']) {
      assert.ok(html.includes(`id="${id}"`), 'thiếu ' + id);
    }
  });

  it('dialog đổi vùng dữ liệu biểu đồ', () => {
    for (const id of ['chartRangeDialog', 'chartRangeInput', 'chartRangeNote', 'chartRangeOk', 'chartRangeCancel']) {
      assert.ok(html.includes(`id="${id}"`), 'thiếu ' + id);
    }
  });
});

describe('P17 · ribbon + contextual module', () => {
  it('ribbon: activateRibbonTab bỏ qua tab ẩn + activeRibbonTab', () => {
    assert.match(ribbon, /export function activateRibbonTab/, 'thiếu activateRibbonTab');
    assert.match(ribbon, /tab\.hidden\) return false/, 'phải chặn tab ẩn');
    assert.match(ribbon, /export function activeRibbonTab/, 'thiếu activeRibbonTab');
    assert.match(ribbon, /\.ribbon-tab\.active/, 'đọc tab active');
  });

  it('contextual: show/hide + loại trừ mọi tab ctx + H hook', () => {
    assert.match(contextual, /export function showContextualTab/);
    assert.match(contextual, /export function hideContextualTab/);
    assert.match(contextual, /const CTX_KINDS = \["charttools", "picturetools", "tabletools", "sparkline"\]/, 'liệt kê đủ 4 loại ctx');
    assert.match(contextual, /for \(const other of CTX_KINDS\)/, 'ẩn các tab ctx kia khi hiện');
    assert.match(contextual, /activateRibbonTab\("home"\)/, 'quay về Home khi ẩn tab đang active');
    assert.match(contextual, /H\.showContextualTab = showContextualTab/);
    assert.match(contextual, /H\.hideContextualTab = hideContextualTab/);
    assert.match(read('sheet.js'), /import "\.\/sheet\.contextual\.js"/, 'thiếu import side-effect');
  });
});

describe('P17 · charts: đổi loại + vùng dữ liệu + tab theo chọn', () => {
  it('hàm mới export + validate bằng buildChartModel', () => {
    assert.match(charts, /export function changeChartType/);
    assert.match(charts, /export function openChartRangeDialog/);
    assert.match(charts, /export function applyChartRangeDialog/);
    assert.match(charts, /buildChartModel\(readMatrix\(s, parseRange\(ch\.range\)\)/);
    assert.match(charts, /buildChartModel\(readMatrix\(s, rg\), \{ type: ch\.type \}\)/);
  });

  it('wiring nút + tab theo chọn/bỏ chọn/xóa/stale', () => {
    for (const id of ['btnChartType', 'btnChartRange', 'btnChartDelete', 'chartTypeDropdown', 'chartRangeOk', 'chartRangeCancel']) {
      assert.match(charts, new RegExp(`\\$\\(\\"${id}\\"\\)`), 'thiếu wire ' + id);
    }
    assert.match(charts, /H\.showContextualTab\?\.\("charttools"\)/, 'hiện tab khi chọn');
    const hides = (charts.match(/H\.hideContextualTab\?\.\("charttools"\)/g) || []).length;
    assert.ok(hides >= 3, 'phải ẩn tab khi bỏ chọn/xóa/stale, hiện ' + hides);
  });
});

describe('P17 · pictures: đổi ảnh + kích thước gốc + tab theo chọn', () => {
  it('hàm mới export + lưu naturalW/H', () => {
    assert.match(pictures, /export function changePicture/);
    assert.match(pictures, /export function resetPictureSize/);
    assert.match(pictures, /naturalW: nw,\s*naturalH: nh/, 'addPicture phải lưu kích thước gốc');
    assert.match(pictures, /pic\.naturalW = nw;\s*pic\.naturalH = nh/, 'changePicture phải cập nhật kích thước gốc');
  });

  it('file input: đổi ảnh khi đang chọn, thêm mới khi không', () => {
    assert.match(pictures, /state\.selectedPictureId\) changePicture\(state\.selectedPictureId/);
    assert.match(pictures, /else addPicture\(/);
  });

  it('wiring nút + tab theo chọn/bỏ chọn/xóa', () => {
    for (const id of ['btnPicChange', 'btnPicReset', 'btnPicDelete']) {
      assert.match(pictures, new RegExp(`\\$\\(\\"${id}\\"\\)`), 'thiếu wire ' + id);
    }
    assert.match(pictures, /H\.showContextualTab\?\.\("picturetools"\)/, 'hiện tab khi chọn');
    const hides = (pictures.match(/H\.hideContextualTab\?\.\("picturetools"\)/g) || []).length;
    assert.ok(hides >= 3, 'phải ẩn tab khi bỏ chọn/xóa/stale, hiện ' + hides);
  });
});

describe('P17 · workbook + CSS', () => {
  it('normalize pictures: naturalW/H mặc định theo w/h', () => {
    const wb = createWorkbook();
    wb.sheets[0].pictures = [
      { id: 'p1', src: 'data:image/png;base64,AAA', name: 'a.png', anchor: 'B2', w: 100, h: 80 }
    ];
    normalizeWorkbook(wb);
    assert.equal(wb.sheets[0].pictures[0].naturalW, 100);
    assert.equal(wb.sheets[0].pictures[0].naturalH, 80);
  });

  it('CSS: tab contextual xanh lá + ẩn bằng hidden', () => {
    assert.match(css, /\.ribbon-tab\[hidden\]\s*\{\s*display:\s*none/, 'tab ẩn phải display none');
    assert.match(css, /\.ribbon-tab-ctx\s*\{\s*color:\s*var\(--accent-green/, 'accent xanh lá');
    assert.match(css, /\.ribbon-tab-ctx\.active/, 'trạng thái active');
  });
});
