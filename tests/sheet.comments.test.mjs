// ============================================================
// Sheet IDE — P13: Review ▸ Show Comments pane (v3.91.0).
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
const comments = read('sheet.comments.js');

describe('P13 · Comments pane', () => {
  it('nút Review + pane HTML', () => {
    assert.match(html, /id="btnShowComments"/);
    assert.match(html, /id="commentsPane"/);
    assert.match(html, /id="cpList"/);
    assert.match(html, /id="cpTitle"/);
    assert.match(html, /id="cpClose"/);
  });

  it('CSS pane + item + empty', () => {
    assert.match(css, /\.comments-pane\s*\{[^}]*position:\s*fixed/);
    assert.match(css, /\.cp-item\b/);
    assert.match(css, /\.cp-empty\b/);
  });

  it('module: danh sách, nhảy tới ô, xóa có bảo vệ', () => {
    assert.match(comments, /export function refreshCommentsPane/);
    assert.match(comments, /export function toggleCommentsPane/);
    assert.match(comments, /setSelection/);
    assert.match(comments, /removeComment/);
    assert.match(comments, /blockIfProtected/);
    assert.match(comments, /paw:comments-changed/);
    assert.match(comments, /\.sheet-tab/);
    assert.match(read('sheet.js'), /import "\.\/sheet\.comments\.js"/);
  });

  it('dialog chú thích + Clear phát sự kiện cập nhật', () => {
    assert.match(read('sheet.cells.js'), /paw:comments-changed/);
    assert.match(read('sheet.clear.js'), /paw:comments-changed/);
  });
});
