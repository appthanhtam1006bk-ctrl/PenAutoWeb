// ============================================================
// Sheet IDE — P7h: dialog thay window.prompt (v3.76.0).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const html = read('sheet.html');
const css = read('sheet.css');
const promptSrc = read('sheet.prompt.js');
const sheetFiles = readdirSync(ui).filter((f) => /^sheet.*\.js$/.test(f));

describe('P7h · dialog thay prompt', () => {
  it('không còn window.prompt trong Sheet IDE', () => {
    for (const f of sheetFiles) {
      assert.doesNotMatch(read(f), /\bprompt\s*\(/, 'còn prompt trong ' + f);
    }
  });

  it('có #promptDialog đủ input/select/textarea + nút', () => {
    for (const id of [
      'promptDialog', 'promptTitle', 'promptMsg', 'promptLabel',
      'promptInput', 'promptSelect', 'promptArea', 'promptAreaRow',
      'promptOk', 'promptCancel'
    ]) {
      assert.ok(html.includes(`id="${id}"`), 'thiếu ' + id);
    }
  });

  it('module prompt: text/select/textarea + Promise', () => {
    assert.match(promptSrc, /export function showPrompt/);
    assert.match(promptSrc, /export function askText/);
    assert.match(promptSrc, /export function askChoice/);
    assert.match(promptSrc, /new Promise/);
    assert.match(promptSrc, /options/);
    assert.match(promptSrc, /multiline/);
    assert.match(promptSrc, /e\.key === "Escape"/);
  });

  it('CSS: input/select/textarea dùng token theme', () => {
    assert.match(css, /#promptSelect,[\s\S]{0,120}#promptArea\s*\{/);
    assert.match(css, /#promptArea\s*\{[^}]*resize:\s*vertical/);
    assert.match(css, /#promptInput:focus/);
    assert.match(css, /#promptAreaRow\[hidden\]/);
  });

  it('các call site dùng dialog mới', () => {
    assert.match(read('sheet.keyboard.js'), /askText\("Đi tới ô"/);
    assert.match(read('sheet.clipboard.js'), /askChoice\("Dán đặc biệt"/);
    assert.match(read('sheet.datatools.js'), /askChoice\("Quản lý tên vùng"/);
    assert.match(read('sheet.cells.js'), /showPrompt\(\{[\s\S]{0,120}multiline: true/);
    assert.match(read('sheet.condformat.js'), /Quản lý định dạng có điều kiện/);
    assert.match(read('sheet.interaction.js'), /askChoice\(`Lỗi \$\{addr\}/);
    assert.match(read('sheet.interaction.js'), /openSeriesDialog[\s\S]{0,220}askChoice\("Chuỗi số \(Series\)"/);
    assert.match(read('sheet.interaction.js'), /askChoice\("Tùy chọn Auto-Fill"/);
    assert.match(read('sheet.interaction.js'), /askChoice\(\s*`Sắp xếp cấp/);
  });
});
