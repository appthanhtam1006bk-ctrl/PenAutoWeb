// ============================================================
// Panels — đồng bộ thông báo "Config riêng cho mode X"
// Mọi master panel đa mode dùng chung _modeNote.js + .pf-mode-note.
// ============================================================
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { installDom, panelHooks } from './helpers.mjs';
import { modeNote, MODE_NOTE_ICON } from '../src/ui/panels/_modeNote.js';
import { PANEL_BASE_CSS } from '../src/ui/panels/_baseCss.js';

installDom();

const panels = await import('../src/ui/designer.panels.js');
const { state } = await import('../src/ui/designer.state.js');
const bd = await import('../src/ui/blockDefs.js');
const { getPanel } = await import('../src/ui/panelRegistry.js');
const { getPanelCtx } = await import('../src/ui/designer.panels.ctx.js');

const PREFIX = '<div class="pf-mode-note">';
const SENTENCE = 'không ảnh hưởng mode khác.';

describe('_modeNote — markup + escape', () => {
  it('markup chuẩn: icon SVG + nhãn in đậm + câu cố định', () => {
    const html = modeNote('Mảng');
    assert.ok(html.startsWith(PREFIX), 'phải mở bằng .pf-mode-note');
    assert.ok(html.includes(MODE_NOTE_ICON), 'phải dùng icon SVG dùng chung');
    assert.ok(MODE_NOTE_ICON.includes('<svg'), 'icon phải là SVG');
    assert.ok(html.includes('Config riêng cho mode <b>Mảng</b>'));
    assert.ok(html.includes(SENTENCE));
    assert.ok(html.endsWith('</div>'));
  });

  it('escape nhãn mode (không chèn HTML thô)', () => {
    const html = modeNote('<img src=x onerror=alert(1)>');
    assert.ok(!html.includes('<img'));
    assert.ok(html.includes('&lt;img'));
  });

  it('nhãn rỗng không nổ', () => {
    assert.ok(modeNote().includes('<b></b>'));
  });
});

describe('CSS dùng chung', () => {
  it('.pf-mode-note nằm trong PANEL_BASE_CSS', () => {
    assert.ok(PANEL_BASE_CSS.includes('.pf-mode-note {'));
    assert.ok(PANEL_BASE_CSS.includes('.pf-mode-note > svg'));
  });

  it('có override theme sáng', () => {
    assert.ok(PANEL_BASE_CSS.includes('body.theme-light .pf-mode-note'));
  });
});

describe('source — không còn bản sao thông báo thủ công', () => {
  const files = readdirSync(fileURLToPath(new URL('../src/ui/panels/', import.meta.url)))
    .filter(f => f.endsWith('.js'));
  const read = (f) => readFileSync(fileURLToPath(new URL('../src/ui/panels/' + f, import.meta.url)), 'utf8');

  it('không file nào còn literal "ⓘ Config riêng cho mode"', () => {
    const bad = files.filter(f => read(f).includes('ⓘ Config riêng cho mode'));
    assert.deepEqual(bad, []);
  });

  it('mọi panel có config theo mode (getSub) đều dùng modeNote', () => {
    const bad = files.filter(f => {
      const src = read(f);
      return src.includes('getSub(b,') && !src.includes('import { modeNote }');
    });
    assert.deepEqual(bad, []);
  });

  it('dialog (5 mode) + wait (4 mode) đều có thông báo', () => {
    assert.equal((read('dialog.js').match(/\$\{modeNote\(/g) || []).length, 5);
    assert.equal((read('wait.js').match(/\$\{modeNote\(/g) || []).length, 1);
    assert.ok(read('wait.js').includes('WAIT_MODES.find'));
  });

  it('modeNote không bị lồng bên trong hint-box của panel', () => {
    for (const f of files) {
      assert.ok(!/class="[a-z]+-hint-box[^"]*">\r?\n\s*\$\{modeNote\(/.test(read(f)),
        `${f}: modeNote phải đứng trước hint-box, không nằm trong`);
    }
  });
});

describe('render runtime — thông báo xuất hiện đúng mode', () => {
  const MIN = { sheets: [{ name: 'S1', rows: 20, cols: 10, cells: {}, formats: {}, borders: {} }], activeSheet: 'S1', namedRanges: {} };

  before(() => { panels.setHooks(panelHooks()); });

  function render(type) {
    const b = bd.createBlock(type);
    state.workbook = MIN;
    state.blocks = [b];
    state.selectedId = b.id;
    state.meta = state.meta || { id: 't.t', name: 'T' };
    return getPanel(type).render(b, getPanelCtx());
  }

  it('forEach mode Mảng', () => {
    const html = render('forEach');
    assert.ok(html.includes('class="pf-mode-note"'));
    assert.ok(html.includes('<b>Mảng</b>'));
  });

  it('dialog mode mặc định có thông báo', () => {
    const html = render('dialog');
    assert.ok(html.includes('class="pf-mode-note"'));
  });

  it('wait mode mặc định có thông báo', () => {
    const html = render('wait');
    assert.ok(html.includes('class="pf-mode-note"'));
    assert.ok(html.includes('<b>Phần tử</b>'));
  });
});
