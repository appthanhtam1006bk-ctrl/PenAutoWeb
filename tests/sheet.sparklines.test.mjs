// ============================================================
// Sheet IDE — P12: Sparklines UI (v3.107.0).
// Insert ▸ Sparklines + tab ngữ cảnh Sparkline + render SVG trong ô.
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
const spk = read('sheet.sparklines.js');
const sheetJs = read('sheet.js');
const render = read('sheet.render.js');
const layout = read('sheet.layout.js');
const contextual = read('sheet.contextual.js');
const help = read('sheet.help.js');

describe('P12 · HTML: Insert Sparklines + tab/panel ngữ cảnh', () => {
  it('3 nút Insert: Line/Column/Win-Loss, SVG đơn sắc (không emoji)', () => {
    for (const id of ['btnSparkLine', 'btnSparkColumn', 'btnSparkWinLoss']) {
      assert.match(html, new RegExp(`id="${id}"`));
    }
    const block = html.slice(html.indexOf('id="btnSparkLine"'), html.indexOf('Sparklines</div>'));
    assert.match(block, /<svg/);
    assert.doesNotMatch(block, /[\u{1F300}-\u{1FAFF}]/u);
  });
  it('tab ngữ cảnh Sparkline ẩn mặc định + panel', () => {
    assert.match(html, /data-ribbon-tab="sparkline" hidden>Sparkline</);
    assert.match(html, /data-ribbon-panel="sparkline" hidden/);
  });
  it('panel đủ control: sửa dữ liệu, 3 type, 6 show, 3 màu, axis, xoá', () => {
    for (const id of ['btnSpkEditData', 'spkTypeLine', 'spkTypeColumn', 'spkTypeStacked',
      'spkShowHigh', 'spkShowLow', 'spkShowFirst', 'spkShowLast', 'spkShowNegative', 'spkShowMarkers',
      'spkColorSeries', 'spkColorNegative', 'spkColorMarkers',
      'spkShowAxis', 'spkAxisMin', 'spkAxisMax', 'spkAxisMinVal', 'spkAxisMaxVal',
      'btnSpkClearSel', 'btnSpkClearGroup']) {
      assert.match(html, new RegExp(`id="${id}"`));
    }
    assert.match(html, /<option value="individual">Tự động từng ô</);
    assert.match(html, /<option value="group">Chung cả nhóm</);
    assert.match(html, /<option value="custom">Tuỳ chỉnh</);
  });
});

describe('P12 · CSS', () => {
  it('sparkline phủ ô nhưng nằm dưới chữ (isolation + z-index:-1)', () => {
    assert.match(css, /\.cell \{ isolation: isolate; \}/);
    assert.match(css, /\.spk-cell \{[^}]*position: absolute;[^}]*z-index: -1;/);
    assert.match(css, /\.spk-cell svg \{[^}]*width: 100%; height: 100%;/);
  });
  it('input màu + input số trục', () => {
    assert.match(css, /\.rg-color \{/);
    assert.match(css, /\.rg-axis-num \{/);
  });
});

describe('P12 · module sheet.sparklines.js', () => {
  it('dùng core thuần + không import feature khác (một chiều)', () => {
    assert.match(spk, /from "\.\.\/core\/table\/sparklines\.js"/);
    assert.doesNotMatch(spk, /from "\.\/sheet\.styles\.js"/);
    assert.doesNotMatch(spk, /from "\.\/sheet\.insert\.js"/);
    assert.doesNotMatch(spk, /from "\.\/sheet\.tables\.js"/);
  });
  it('sync tab nhường chart/ảnh + refresh panel đủ cờ', () => {
    assert.match(spk, /function syncSparklineTab\(s\)/);
    assert.match(spk, /state\.selectedChartId \|\| state\.selectedPictureId/);
    assert.match(spk, /spkShowHigh", "high"/);
    assert.match(spk, /spkShowMarkers", "markers", isLine/);
    assert.match(spk, /el\.disabled = !enabled/);
  });
  it('render: computeCell + tôn trọng displayHidden', () => {
    assert.match(spk, /computeCell\(s\.name, rr, cc\)/);
    assert.match(spk, /if \(!g\.displayHidden && \(isRowHidden\(s, rr\) \|\| isColHidden\(s, cc\)\)\) return null/);
    assert.match(spk, /class="spk-cell"/);
  });
  it('đăng ký 4 hooks', () => {
    for (const h of ['syncSparklineTab', 'sparklineSvgFor', 'shiftSparklines', 'openCreateSparkline']) {
      assert.match(spk, new RegExp(`H\\.${h} = `));
    }
  });
  it('đổi màu điểm gán cả 5 khóa markers/first/last/high/low', () => {
    assert.match(spk, /\["markers", "first", "last", "high", "low"\]/);
  });
  it('mutations qua pushHistory + blockIfProtected; dialog Escape/Enter', () => {
    assert.match(spk, /pushHistory\(label\)/);
    assert.match(spk, /blockIfProtected\(label\)/);
    assert.match(spk, /e\.key === "Escape"/);
    assert.match(spk, /e\.key === "Enter" && \(e\.target === dataIn \|\| e\.target === locIn\)/);
  });
});

describe('P12 · wiring', () => {
  it('sheet.js nạp module; render chèn SVG + sync tab', () => {
    assert.match(sheetJs, /import "\.\/sheet\.sparklines\.js"/);
    assert.match(render, /H\.syncSparklineTab\?\.\(s\)/);
    assert.match(render, /const spkSvg = H\.sparklineSvgFor\?\.\(s, r, c, w, h\)/);
    assert.match(render, /if \(spkSvg\) inner \+= spkSvg/);
  });
  it('insert/delete hàng-cột dịch sparkline theo', () => {
    const calls = (layout.match(/H\.shiftSparklines\?\.\(s, "(row|col)", (at|r1|c1), -?count\);/g) || []);
    assert.equal(calls.length, 4);
  });
  it('CTX_KINDS có sparkline', () => {
    assert.match(contextual, /const CTX_KINDS = \["charttools", "picturetools", "tabletools", "sparkline"\]/);
  });
  it('Help có mục Sparklines', () => {
    assert.match(help, /<b>Sparklines<\/b>/);
    assert.match(help, /tab <b>Sparkline<\/b>/);
  });
});