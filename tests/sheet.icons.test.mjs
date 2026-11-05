// ============================================================
// Sheet IDE — P8: icon SVG dùng chung, không còn emoji (v3.79.0).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

const icons = read('sheet.icons.js');
const html = read('sheet.html');
const borders = read('sheet.borders.js');
const interaction = read('sheet.interaction.js');
const filtersort = read('sheet.filtersort.js');
const cells = read('sheet.cells.js');
const condformat = read('sheet.condformat.js');

describe('P8 · icon SVG dùng chung', () => {
  it('sheet.icons.js export SICON/sIcon, SVG currentColor', () => {
    assert.match(icons, /const SICON = \{/);
    assert.match(icons, /currentColor/);
    assert.match(icons, /function sIcon/);
    assert.match(icons, /export \{ SICON, sIcon, cfIconSvg, cfIconSetPreview/);
    assert.doesNotMatch(icons, EMOJI);
    for (const k of ['palette', 'pencil', 'grid', 'eraser', 'gear', 'search', 'bookmark', 'clock', 'broom', 'scissors', 'refresh', 'eye', 'bolt', 'hash', 'close', 'paintbrush']) {
      assert.ok(icons.includes(k + ":"), 'thiếu icon ' + k);
    }
  });

  it('không còn emoji trong bất kỳ file sheet UI', () => {
    for (const f of readdirSync(ui).filter((x) => /^sheet.*\.(js|html|css)$/.test(x))) {
      assert.doesNotMatch(read(f), EMOJI, 'còn emoji trong ' + f);
    }
  });

  it('dialog/undo dùng SVG thay emoji', () => {
    assert.match(html, /id="undoPanelClose"[\s\S]{0,160}<svg/);
    assert.match(html, /Lịch sử hoàn tác/);
    assert.match(html, /Xóa dòng trùng lặp<\/div>/);
    assert.match(html, /Tách cột \(Text to Columns\)<\/div>/);
  });

  it('module dùng SICON thay emoji', () => {
    assert.match(borders, /SICON\.palette/);
    assert.match(borders, /SICON\.pencil/);
    assert.match(borders, /SICON\.eraser/);
    assert.match(interaction, /SICON\.paintbrush/);
    assert.match(interaction, /SICON\.eye/);
    assert.match(interaction, /SICON\.bolt/);
    assert.match(filtersort, /SICON\.hash/);
    assert.match(cells, /SICON\.search/);
    assert.match(condformat, /SICON\.palette/);
  });
});
