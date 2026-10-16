// sheet.css — hồi quy theme (2 fix): statusbar theo theme + icon Borders đồng bộ.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css = fs.readFileSync('src/ui/sheet.css', 'utf8');

describe('sheet.css · theme', () => {
  it('.statusbar dùng token theme (không hardcode màu sáng)', () => {
    const m = css.match(/\n\.statusbar\s*\{([\s\S]*?)\n\}/);
    assert.ok(m, 'có rule .statusbar');
    assert.match(m[1], /background:\s*var\(--bg-panel\)/, 'statusbar dùng var(--bg-panel)');
    assert.ok(!/#f3f2f1/.test(m[1]), 'không hardcode #f3f2f1');
  });

  it('#btnBorders không ép màu accent (icon SVG đồng bộ) — chỉ còn active', () => {
    assert.ok(!/#btnBorders\s*\{[^}]*color:\s*var\(--accent-blue\)/.test(css),
      'không ép #btnBorders = var(--accent-blue)');
  });
});
