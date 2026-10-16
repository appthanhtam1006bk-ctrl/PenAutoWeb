// ============================================================
// IDE (options) — Ribbon chuẩn Designer + icon SVG + theme
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, '..', 'src', 'ui', 'options.html'), 'utf8');
const js = readFileSync(join(here, '..', 'src', 'ui', 'options.js'), 'utf8');

describe('IDE (options) — Ribbon + icon SVG + theme', () => {
  it('có ribbon (thay menubar) + QAT + theme toggle', () => {
    assert.match(html, /<div class="ribbon">/, 'thiếu .ribbon');
    assert.doesNotMatch(html, /<div class="menubar">/, 'không còn .menubar');
    assert.ok(html.includes('class="qat"'), 'thiếu .qat');
    assert.ok(html.includes('id="ideTheme"'), 'thiếu nút theme');
    for (const cmd of ['new', 'import', 'export', 'exportAll', 'designer']) {
      assert.ok(html.includes(`data-cmd="${cmd}"`), 'thiếu data-cmd ' + cmd);
    }
  });

  it('CSS ribbon + light theme', () => {
    assert.match(html, /\.ribbon-groups\s*\{/, 'thiếu .ribbon-groups');
    assert.match(html, /\.mb-item\.rg-big/, 'thiếu .mb-item.rg-big');
    assert.match(html, /body\.theme-light\s*\{/, 'thiếu body.theme-light');
    assert.match(html, /--bg-app:\s*#ffffff/, 'thiếu biến nền sáng');
  });

  it('JS: theme + icon SVG (không còn emoji icon tĩnh)', () => {
    assert.match(js, /applyIdeTheme/, 'thiếu applyIdeTheme');
    assert.match(js, /paw:ide\.theme/, 'thiếu IDE_THEME_KEY');
    assert.match(js, /import \{[^}]*emojisToSvg[^}]*\} from "\.\/designer\.icons\.js"/, 'thiếu import emojisToSvg');
    assert.match(js, /function setStatus\(kind, text\) \{[\s\S]*?txt\.innerHTML = emojisToSvg/, 'setStatus phải dùng innerHTML SVG');
    // Một số emoji icon cũ phải đã được thay bằng SVG
    assert.doesNotMatch(html, /🗋 Mới|📂 Import|📦 Export tất cả/, 'menubar icon cũ chưa đổi');
    assert.doesNotMatch(html, /✎ Editor|🔐 Vault|📁 Files/, 'tab icon cũ chưa đổi');
    assert.ok((html.match(/<svg/g) || []).length > 20, 'IDE phải có nhiều icon SVG');
  });

  it('Save ở QAT (cạnh Theme) + bỏ card Giao diện khỏi Cài đặt', () => {
    const qat = html.slice(html.indexOf('class="qat"'), html.indexOf('class="ribbon-body"'));
    assert.ok(qat.includes('id="edSave"'), 'Save phải ở QAT');
    assert.ok(qat.includes('id="ideTheme"'), 'Theme phải ở QAT');
    assert.ok(qat.indexOf('id="edSave"') < qat.indexOf('id="ideTheme"'), 'Save đứng trước Theme');
    assert.doesNotMatch(html, /Giao diện<\/div>/, 'đã bỏ card Giao diện');
    assert.doesNotMatch(html, /id="setTheme"|id="setDensity"/, 'đã bỏ control theme/density trong Cài đặt');
    assert.doesNotMatch(js, /setTheme|setDensity/, 'JS không còn tham chiếu setTheme/setDensity');
  });

  it('QAT size đồng bộ Designer (min-width 26 · padding 0 5px · svg 16)', () => {
    assert.match(html, /\.qat-btn \{ min-width: 26px; height: 26px; padding: 0 5px;/, 'IDE .qat-btn phải khớp Designer');
    assert.match(html, /\.qat-btn svg \{ width: 16px; height: 16px;/, 'IDE .qat-btn svg phải 16px');
  });

  it('Toast thông báo: góc trên-phải · gọn · màu sáng/tối', () => {
    const nt = readFileSync(join(here, '..', 'src', 'shared', 'notify.js'), 'utf8');
    assert.match(nt, /align-items:\s*flex-end;/, 'toast phải neo phải');
    assert.match(nt, /right:\s*16px;\s*\n\s*left:\s*auto;/, 'toast root phải neo góc phải');
    assert.match(nt, /grid-template-columns:\s*22px 1fr auto/, 'toast phải gọn (icon 22px)');
    assert.match(nt, /\.paw-toast\[data-kind="ok"\]\s*\{\s*border-left-color:/, 'kind dùng viền trái màu');
    assert.match(nt, /body\.theme-light \.paw-toast/, 'thiếu override toast cho theme sáng');
  });
});
