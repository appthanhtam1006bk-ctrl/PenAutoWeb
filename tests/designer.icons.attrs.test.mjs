// ============================================================
// Regression: emojisToSvg() KHÔNG được nhét <svg> vào attribute value.
// Bug v3.102.0: panel "Chụp ảnh" có title="⚠ Mode này cần CDP…" → emoji ⚠
// thay bằng <svg viewBox="0 0 16 16" …>; dấu nháy kép đầu tiên của viewBox
// cắt cụt title=, phần còn lại bị parser coi là text → chuỗi tooltip hiển thị
// chồng lấn khắp panel.
// ============================================================
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { installDom, panelHooks } from './helpers.mjs';
import { emojisToSvg, EMOJI_SVG } from '../src/ui/designer.icons.js';

installDom();
const { getPanel } = await import('../src/ui/panelRegistry.js');
const { getPanelCtx } = await import('../src/ui/designer.panels.ctx.js');
const panels = await import('../src/ui/designer.panels.js');
const { state } = await import('../src/ui/designer.state.js');
const bd = await import('../src/ui/blockDefs.js');

/** HTML panel của 1 block, qua đúng pipeline render của Designer. */
function panelHtml(b) {
  return emojisToSvg(getPanel(b.type).render(b, getPanelCtx()));
}

before(() => panels.setHooks(panelHooks()));

// Tokenizer tối giản: tách HTML thành các tag (từ '<' tới '>' kết thúc tag,
// tôn trọng nháy đơn/kép bao attribute value) và text node xen giữa.
function splitHtml(html) {
  const tags = [];
  const texts = [];
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) { texts.push(html.slice(i)); break; }
    texts.push(html.slice(i, lt));
    let j = lt + 1;
    let quote = null;
    for (; j < html.length; j++) {
      const c = html[j];
      if (quote) { if (c === quote) quote = null; }
      else if (c === '"' || c === "'") quote = c;
      else if (c === '>') break;
    }
    tags.push(html.slice(lt, j < html.length ? j + 1 : html.length));
    i = j + 1;
  }
  return { tags, texts };
}

/** Bỏ mọi tag → chỉ còn text node (tooltip phải nằm trong attribute, không lộ ra text). */
function stripTags(html) {
  return splitHtml(html).texts.join('');
}

/** Markup còn lành: không tag nào chứa SVG, không attribute bị cắt tại SVG, mọi svg có viewBox+size. */
function assertHtmlIntact(html, label) {
  for (const seg of splitHtml(html).tags) {
    // seg bắt đầu bằng '<' — '<svg' ngay đầu là thẻ svg hợp lệ,
    // '<svg' xuất hiện SAU đó nghĩa là SVG bị nhét vào attribute value.
    assert.ok(seg.indexOf('<svg', 1) < 0, `${label}: SVG lọt vào trong tag → ${seg.slice(0, 90)}`);
    assert.ok(!/="\s*<svg/.test(seg), `${label}: attribute bị cắt tại SVG → ${seg.slice(0, 90)}`);
  }
  assert.ok(!html.includes('title="<svg'), `${label}: title bị cắt cụt`);
  assert.ok(!html.includes('data-tip="<svg'), `${label}: data-tip bị cắt cụt`);
  for (const svg of html.match(/<svg[^>]*>/g) || []) {
    assert.ok(/viewBox="0 0 16 16"/.test(svg), `${label}: svg thiếu viewBox → ${svg}`);
    assert.ok(/width="16"/.test(svg) && /height="16"/.test(svg), `${label}: svg thiếu size → ${svg}`);
  }
}

describe('emojisToSvg — chỉ thay emoji trong text node', () => {
  it('emoji trong title= giữ nguyên, emoji trong text vẫn → SVG', () => {
    const out = emojisToSvg('<span title="⚠ Cẩn thận">⚠ Cẩn thận</span>');
    assert.ok(out.includes('title="⚠ Cẩn thận"'), out);
    assert.ok(out.includes('<svg'), out);
    assertHtmlIntact(out, 'title');
  });

  it('emoji trong data-tip= (tooltip CSS attr()) giữ nguyên', () => {
    const out = emojisToSvg('<i class="pf-tip" data-tip="🎯 Mục tiêu\nDòng 2">?</i>');
    assert.ok(out.includes('data-tip="🎯 Mục tiêu'), out);
    assertHtmlIntact(out, 'data-tip');
  });

  it('attribute value chứa ">" không bị cắt sớm', () => {
    const out = emojisToSvg('<span title="a > b ⚠ c">x</span>');
    assert.ok(out.includes('title="a > b ⚠ c"'), out);
    assertHtmlIntact(out, 'gt trong attribute');
  });

  it('nội dung <textarea> / <style> / <option> không bị SVG hóa', () => {
    const warn = '⚠', pen = '✏';
    const ta = emojisToSvg('<textarea>' + warn + ' code ' + pen + '</textarea>');
    assert.ok(/<textarea>[^<]*<\/textarea>/.test(ta), ta);
    const st = emojisToSvg('<style>.a::before{content:"' + warn + '"}</style>');
    assert.ok(st.includes('content:"' + warn + '"'), st);
    const op = emojisToSvg('<select><option>' + '📄' + ' Full page</option></select>');
    assert.ok(op.includes('<option>' + '📄' + ' Full page</option>'), op);
  });

  it('emoji chưa map trong text node giữ nguyên, không crash', () => {
    assert.equal(emojisToSvg('🦄'), '🦄');
    assert.equal(emojisToSvg(null), null);
    assert.equal(emojisToSvg(''), '');
  });

  it('mọi SVG sinh ra đều có viewBox + size + currentColor', () => {
    const chars = Object.keys(EMOJI_SVG);
    const out = emojisToSvg(chars.join(''));
    assertHtmlIntact(out, 'toàn bộ map');
    assert.equal((out.match(/<svg/g) || []).length, chars.length);
    assert.ok(out.includes('currentColor'), 'icon dùng currentColor');
  });
});

describe('panel Chụp ảnh — HTML sau emojisToSvg còn lành (5 mode)', () => {
  const MODES = ['viewport', 'fullpage', 'element', 'region', 'sequence'];

  before(() => {
    state.workbook = { sheets: [{ name: 'S1', rows: 20, cols: 10, cells: {}, formats: {}, borders: {} }], activeSheet: 'S1', namedRanges: {} };
    state.meta = state.meta || { id: 't.t', name: 'T' };
  });

  for (const mode of MODES) {
    it(`mode ${mode}: không vỡ attribute, có icon SVG`, () => {
      const b = bd.createBlock('screenshot');
      b.params.mode = mode;
      state.blocks = [b];
      state.selectedId = b.id;
      const html = panelHtml(b);
      assert.ok(html.length > 200, `${mode}: panel rỗng`);
      assertHtmlIntact(html, `screenshot/${mode}`);
      assert.ok(html.includes('<svg'), `${mode}: mode icon phải là SVG`);
    });
  }

  it('tooltip giữ nguyên trong attribute, text node không dính residue SVG', () => {
    const b = bd.createBlock('screenshot');
    b.params.mode = 'fullpage';
    state.blocks = [b];
    state.selectedId = b.id;
    const html = panelHtml(b);
    // Emoji phải còn nguyên trong attribute (title/data-tip) — không bị SVG hóa.
    assert.ok(html.includes('title="⚠ Mode này cần CDP'), 'title mất emoji / bị cắt');
    assert.ok(html.includes('data-tip="⚠ Mode này cần CDP'), 'data-tip mất emoji / bị cắt');
    // Dấu hiệu HTML vỡ: thuộc tính svg tràn ra ngoài tag thành text.
    const textOnly = stripTags(html);
    for (const residue of ['viewBox=', 'stroke-linejoin', '0 0 16 16']) {
      assert.ok(!textOnly.includes(residue), `text node chứa residue SVG: ${residue}`);
    }
  });
});
