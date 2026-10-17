// ============================================================
// Sheet IDE — P2c: Fill dropdown (v3.80.0).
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
const interaction = read('sheet.interaction.js');
const icons = read('sheet.icons.js');

describe('P2c · Fill dropdown', () => {
  it('HTML: split button Fill (không còn disabled)', () => {
    assert.match(html, /id="fillSplitBtn"/);
    assert.match(html, /id="btnFillDown"/);
    assert.match(html, /id="btnFillDropdown"/);
    assert.doesNotMatch(html, /Điền \(Fill\) — chưa hỗ trợ/);
  });

  it('đủ 4 hướng + Series + Flash Fill', () => {
    for (const fn of ['fillSelectionFromTop', 'fillSelectionFromLeft', 'fillSelectionFromBottom', 'fillSelectionFromRight']) {
      assert.match(interaction, new RegExp('function ' + fn + '\\(\\)'));
    }
    assert.match(interaction, /dir:\s*"up"/);
    assert.match(interaction, /dir:\s*"left"/);
    assert.match(interaction, /function openFillMenu\(anchor\)/);
    assert.match(interaction, /cmd: "fillDown"/);
    assert.match(interaction, /cmd: "fillUp"/);
    assert.match(interaction, /cmd: "series"/);
    assert.match(interaction, /cmd: "flashFill"/);
  });

  it('handler context menu cho 4 hướng', () => {
    assert.match(interaction, /case "fillDown": fillSelectionFromTop\(\)/);
    assert.match(interaction, /case "fillRight": fillSelectionFromLeft\(\)/);
    assert.match(interaction, /case "fillUp": fillSelectionFromBottom\(\)/);
    assert.match(interaction, /case "fillLeft": fillSelectionFromRight\(\)/);
  });

  it('icon mũi tên SVG currentColor', () => {
    for (const k of ['arrowDown', 'arrowUp', 'arrowLeft', 'arrowRight']) {
      assert.match(icons, new RegExp(k + ':'));
    }
    assert.match(icons, /currentColor/);
  });
});
