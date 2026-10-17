// ============================================================
// Sheet IDE — P0 typography & grid metrics (Excel 2021).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const css = readFileSync(join(ui, 'sheet.css'), 'utf8');
const layout = readFileSync(join(ui, 'sheet.layout.js'), 'utf8');
const core = readFileSync(join(ui, 'sheet.core.js'), 'utf8');

describe('P0 · typography & metrics Excel 2021', () => {
  it('kích thước mặc định: cột 64px, hàng 20px', () => {
    assert.match(core, /const DEFAULT_COL_W = 64;/);
    assert.match(core, /const DEFAULT_ROW_H = 20;/);
  });

  it('header: hàng 36px, cột 22px', () => {
    assert.match(css, /--row-hdr-w:\s*36px/);
    assert.match(css, /--col-hdr-h:\s*22px/);
  });

  it('font UI Segoe UI 12px; cell Calibri 14.67px (11pt)', () => {
    assert.match(css, /font:\s*12px\/1\.4 "Segoe UI", system-ui, sans-serif/);
    assert.match(css, /\.cell \{\s*position:\s*absolute;[\s\S]{0,300}?font-family:\s*Calibri, "Segoe UI", sans-serif/);
    assert.match(css, /\.cell \{\s*position:\s*absolute;[\s\S]{0,400}?font-size:\s*14\.67px/);
    assert.match(css, /\.cell \{\s*position:\s*absolute;[\s\S]{0,500}?line-height:\s*18px/);
  });

  it('ribbon label 10px + formula bar dùng Calibri', () => {
    assert.match(css, /\.rg-btn-label\s*\{[^}]*font-size:\s*10px/);
    assert.match(css, /\.rg-label\s*\{[^}]*font-size:\s*10px/);
    assert.match(css, /\.fb-value\s*\{[^}]*font:\s*14px Calibri/);
    assert.match(css, /\.fb-addr\s*\{[^}]*font:\s*13px Calibri/);
  });

  it('autofit row đo theo font size + line-height', () => {
    assert.match(layout, /function measureTextWidth/);
    assert.match(layout, /size \* 4 \/ 3/);
    assert.match(layout, /lines \* lineH \+ 2/);
  });
});
