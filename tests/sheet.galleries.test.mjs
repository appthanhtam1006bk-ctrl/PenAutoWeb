// ============================================================
// Sheet IDE — P19: Galleries Review/View (v3.102.0).
// Điều hướng chú thích Trước/Sau (nhảy tới ô) + gallery chế độ xem.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// ── DOM stub: sheet.comments.js kéo theo render/history/protect — ──
//    wiring module-level chỉ cần element giả có addEventListener. ──
const el = () => ({
  style: {},
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  addEventListener() {}, removeEventListener() {},
  querySelector: () => null, querySelectorAll: () => [],
  appendChild() {}, insertAdjacentHTML() {},
  set innerHTML(v) {}, get innerHTML() { return ''; },
  hidden: false, dataset: {},
  getBoundingClientRect: () => ({ left: 100, top: 100, bottom: 124, width: 60, height: 24, right: 160 }),
  scrollLeft: 0, scrollTop: 0, clientWidth: 1000, clientHeight: 800,
  value: '', textContent: ''
});
globalThis.document = {
  addEventListener() {}, getElementById: () => el(), createElement: () => el(),
  querySelector: () => null, querySelectorAll: () => [], body: el(), head: el()
};
globalThis.window = { addEventListener() {}, innerWidth: 1280 };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
globalThis.localStorage = { getItem: () => null, setItem() {} };

const { nextCommentIndex } = await import('../src/ui/sheet.comments.js');

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

const ITEMS = [
  { r: 0, c: 2 },
  { r: 1, c: 0 },
  { r: 3, c: 1 }
];

describe('P19 · nextCommentIndex thuần', () => {
  it('dir +1: chú thích sau ô focus (r-major)', () => {
    assert.equal(nextCommentIndex(ITEMS, { r: 1, c: 0 }, 1), 2);
    assert.equal(nextCommentIndex(ITEMS, { r: 0, c: 2 }, 1), 1);
    assert.equal(nextCommentIndex(ITEMS, { r: 2, c: 5 }, 1), 2);
  });

  it('dir +1: quay vòng về đầu khi hết', () => {
    assert.equal(nextCommentIndex(ITEMS, { r: 3, c: 1 }, 1), 0);
    assert.equal(nextCommentIndex(ITEMS, { r: 9, c: 9 }, 1), 0);
  });

  it('dir -1: chú thích trước ô focus', () => {
    assert.equal(nextCommentIndex(ITEMS, { r: 1, c: 0 }, -1), 0);
    assert.equal(nextCommentIndex(ITEMS, { r: 3, c: 0 }, -1), 1);
    assert.equal(nextCommentIndex(ITEMS, { r: 3, c: 1 }, -1), 1);
  });

  it('dir -1: quay vòng về cuối khi ở trước chú thích đầu', () => {
    assert.equal(nextCommentIndex(ITEMS, { r: 0, c: 0 }, -1), 2);
  });

  it('danh sách rỗng → -1', () => {
    assert.equal(nextCommentIndex([], { r: 0, c: 0 }, 1), -1);
    assert.equal(nextCommentIndex(null, { r: 0, c: 0 }, -1), -1);
  });
});

describe('P19 · UI wiring', () => {
  const html = read('sheet.html');
  const css = read('sheet.css');
  const comments = read('sheet.comments.js');
  const view = read('sheet.view.js');
  const keytips = read('sheet.keytips.js');

  it('HTML: nút điều hướng chú thích + gallery Views', () => {
    for (const id of ['btnCommentPrev', 'btnCommentNext', 'btnViewGallery', 'viewGallery']) {
      assert.ok(html.includes(`id="${id}"`), 'thiếu ' + id);
    }
    assert.match(html, /id="btnCommentPrev" title="Đến chú thích trước"/);
    assert.match(html, /id="btnCommentNext" title="Đến chú thích sau"/);
    for (const mode of ['normal', 'page-break', 'page-layout']) {
      assert.ok(html.includes(`data-mode="${mode}"`), 'thiếu mục ' + mode);
    }
    assert.match(html, /id="viewGallery" hidden/, 'gallery ẩn mặc định');
  });

  it('comments.js: jumpComment + pure helper + wiring', () => {
    assert.match(comments, /export function nextCommentIndex/);
    assert.match(comments, /export function jumpComment/);
    assert.match(comments, /setSelection\(it\.r, it\.c\)/, 'nhảy tới ô chú thích');
    assert.match(comments, /Không có chú thích/, 'toast khi sheet trống');
    assert.match(comments, /btnCommentPrev"\)\?\.addEventListener\("click", \(\) => jumpComment\(-1\)\)/);
    assert.match(comments, /btnCommentNext"\)\?\.addEventListener\("click", \(\) => jumpComment\(\+1\)\)/);
  });

  it('view.js: gallery mở/đóng + apply + sync active', () => {
    assert.match(view, /export function openViewGallery/);
    assert.match(view, /export function closeViewGallery/);
    assert.match(view, /applyViewMode\(item\.dataset\.mode \|\| "normal"\)/);
    assert.match(view, /el\.classList\.toggle\("active", el\.dataset\.mode === current\)/, 'đánh dấu chế độ đang dùng');
    assert.match(view, /btnViewGallery"\)\?\.addEventListener\("click"/);
    assert.match(view, /window\.innerWidth - 350/, 'clamp vị trí gallery');
    assert.match(view, /!g\.contains\(target\) && !\$\("btnViewGallery"\)\?\.contains\(target\)/, 'đóng khi click ngoài');
  });

  it('keytips: phím tắt mới không trùng trong tab', () => {
    assert.match(keytips, /btnCommentPrev: "P", btnCommentNext: "N"/);
    assert.match(keytips, /btnViewGallery: "V"/);
  });

  it('CSS: mục active + 3 cột gallery', () => {
    assert.match(css, /\.cg-item\.active\s*\{/);
    assert.match(css, /\.cg-item\.active span\s*\{[^}]*accent-green/);
    assert.match(css, /\.cg-views\s*\{[^}]*repeat\(3, 1fr\)/);
  });
});
