// ============================================================
// P9 — Screenshot + pixel-diff tool (v3.87.0).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

const tool = read('tools/screenshots.mjs');
const pkg = JSON.parse(read('package.json'));
const gitignore = read('.gitignore');

describe('P9 · screenshots tool', () => {
  it('scenarios + CDP + PNG diff/encode', () => {
    for (const name of ['home', 'backstage', 'help', 'data', 'styles', 'pagelayout', 'review', 'zoom', 'formulas', 'comments', 'charts', 'chartgallery', 'picture', 'link', 'wbstat', 'font', 'condformat', 'filter', 'table', 'sparkline']) {
      assert.ok(tool.includes(`name: '${name}'`), 'thiếu scenario ' + name);
    }
    assert.match(tool, /Page\.captureScreenshot/);
    assert.match(tool, /Page\.addScriptToEvaluateOnNewDocument/);
    assert.match(tool, /function decodePng/);
    assert.match(tool, /function encodePng/);
    assert.match(tool, /function diffPng/);
    assert.match(tool, /crc32/);
  });

  it('npm scripts + gitignore', () => {
    assert.equal(pkg.scripts.shots, 'node tools/screenshots.mjs');
    assert.equal(pkg.scripts['shots:update'], 'node tools/screenshots.mjs --update');
    assert.match(gitignore, /screenshots\/actual\//);
    assert.match(gitignore, /screenshots\/diff\//);
  });

  it('baseline đủ 20 ảnh PNG hợp lệ', () => {
    const dir = join(root, 'screenshots', 'baseline');
    assert.ok(existsSync(dir), 'thiếu screenshots/baseline');
    const files = readdirSync(dir).filter((f) => f.endsWith('.png'));
    assert.equal(files.length, 20);
    assert.ok(files.includes('condformat.png'), 'thiếu baseline Conditional Formatting');
    assert.ok(files.includes('table.png'), 'thiếu baseline Excel Tables');
    assert.ok(files.includes('sparkline.png'), 'thiếu baseline Sparklines');
    for (const f of files) {
      const b = readFileSync(join(dir, f));
      assert.equal(b.readUInt32BE(0), 0x89504e47, 'PNG signature: ' + f);
    }
  });

  it('có tài liệu sử dụng', () => {
    assert.ok(existsSync(join(root, 'docs', 'SCREENSHOTS.md')));
    const doc = read('docs/SCREENSHOTS.md');
    assert.match(doc, /shots:update/);
    assert.match(doc, /CHROME_PATH/);
  });
});
