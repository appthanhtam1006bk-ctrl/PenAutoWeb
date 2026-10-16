// ============================================================
// Designer — Ribbon Office 365 (không tab, cụm icon theo tính năng)
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { emojisToSvg, blockIcon } from '../src/ui/designer.icons.js';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const html = readFileSync(join(ui, 'designer.html'), 'utf8');
const css = readFileSync(join(ui, 'designer.css'), 'utf8');
const js = readFileSync(join(ui, 'designer.js'), 'utf8');

const header = html.slice(html.indexOf('<header class="ribbon">'), html.indexOf('</header>'));

describe('Designer — Ribbon Office 365 (không tab)', () => {
  it('KHÔNG còn tab/panel ribbon', () => {
    assert.doesNotMatch(html, /ribbon-tab/, 'không được còn nút tab ribbon');
    assert.doesNotMatch(html, /data-dtab/, 'không được còn data-dtab');
    assert.doesNotMatch(html, /data-dpanel/, 'không được còn data-dpanel');
  });

  it('gom đủ cụm icon theo tính năng trên ribbon', () => {
    for (const g of ['Tệp', 'Công cụ', 'Sắp xếp bước', 'Điều khiển', 'Tab đích', 'Thống kê']) {
      assert.ok(header.includes(`>${g}</div>`), 'thiếu cụm ' + g);
    }
  });

  it('giữ nguyên id điều khiển + data-cmd menu', () => {
    for (const id of ['btnRun', 'btnStop', 'btnUp', 'btnDown', 'btnIndent', 'btnOutdent', 'btnUndo', 'btnRedo', 'btnSave', 'btnTabPick', 'fileInput']) {
      assert.ok(html.includes(`id="${id}"`), 'thiếu id ' + id);
    }
    for (const cmd of ['new', 'import', 'export', 'exportAll', 'validate', 'ide']) {
      assert.ok(html.includes(`data-cmd="${cmd}"`), 'thiếu data-cmd ' + cmd);
    }
  });

  it('icon ribbon là SVG đơn sắc (không emoji ở header)', () => {
    assert.ok(header.includes('<svg'), 'header phải dùng SVG');
    assert.doesNotMatch(header, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, 'header không còn emoji');
    assert.match(header, /viewBox="0 0 16 16"/, 'icon SVG 16×16');
  });

  it('JS: icon tab-picker SVG; không bind tab ribbon', () => {
    assert.match(js, /ICON_TARGET/, 'thiếu ICON_TARGET');
    assert.match(js, /innerHTML = ICON_GLOBE/, 'tab-picker phải đổi sang SVG toàn cầu');
    assert.doesNotMatch(js, /iconEl\.textContent = "🎯"/, 'không dùng emoji cho tab-picker');
    assert.doesNotMatch(js, /querySelectorAll\("\.ribbon-tab"\)/, 'không còn bind tab ribbon');
  });

  it('CSS có style ribbon Office 365', () => {
    assert.match(css, /\.ribbon\s*\{/, 'thiếu .ribbon');
    assert.match(css, /\.rg-btn\.rg-big/, 'thiếu .rg-btn.rg-big');
    assert.match(css, /\.rg-btn\.rg-run/, 'thiếu .rg-btn.rg-run');
  });

  it('theme Sáng/Tối: nút + CSS + JS persistence', () => {
    assert.ok(html.includes('id="btnTheme"'), 'thiếu btnTheme');
    assert.match(css, /body\.theme-light\s*\{/, 'thiếu body.theme-light');
    assert.match(css, /--bg-app:#ffffff/, 'thiếu biến nền sáng');
    assert.match(js, /applyDesignerTheme/, 'thiếu applyDesignerTheme');
    assert.match(js, /paw:designer\.theme/, 'thiếu THEME_KEY');
    assert.match(js, /classList\.toggle\("theme-light"/, 'thiếu toggle theme-light');
  });

  it('QAT: Save/Undo/Redo/Theme bên trái + tên kịch bản bên phải', () => {
    const qi = header.indexOf('class="qat"');
    const save = header.indexOf('id="btnSave"');
    const undo = header.indexOf('id="btnUndo"');
    const redo = header.indexOf('id="btnRedo"');
    const theme = header.indexOf('id="btnTheme"');
    const spacer = header.indexOf('qat-spacer');
    const info = header.indexOf('id="designerScenarioInfo"');
    assert.ok(qi >= 0 && save > qi && undo > save && redo > undo && theme > redo, 'thứ tự Save → Undo → Redo → Theme');
    assert.ok(spacer > theme && info > spacer, 'tên kịch bản nằm sau spacer (góc phải)');
    assert.match(header, /class="qat-scenario"/, 'thiếu .qat-scenario');
  });

  it('JS cập nhật tên kịch bản (scenario » block)', () => {
    assert.match(js, /function updateScenarioInfo\(\)/, 'thiếu updateScenarioInfo');
    assert.match(js, /designerScenarioInfo/, 'thiếu id designerScenarioInfo');
    assert.ok(js.includes('updateScenarioInfo();'), 'phải gọi updateScenarioInfo() trong render');
    assert.match(css, /\.qat-scenario\s*\{/, 'thiếu CSS .qat-scenario');
  });
});

describe('Designer — Icon SVG đồng bộ (chrome + palette + step + detail)', () => {
  const icons = readFileSync(join(ui, 'designer.icons.js'), 'utf8');
  const table = readFileSync(join(ui, 'designer.table.js'), 'utf8');
  const detail = readFileSync(join(ui, 'designer.panels.detail.js'), 'utf8');

  it('module icon: blockIcon + UI_ICONS', () => {
    assert.match(icons, /export function blockIcon\(/, 'thiếu blockIcon');
    assert.match(icons, /export const UI_ICONS/, 'thiếu UI_ICONS');
    assert.match(icons, /viewBox="0 0 16 16"/, 'icon phải SVG 16×16');
  });
  it('palette (action panel) + step + detail dùng blockIcon', () => {
    assert.match(table, /import \{[^}]*blockIcon[^}]*\} from "\.\/designer\.icons\.js"/, 'table chưa import blockIcon');
    assert.match(table, /<span class="icon">\$\{blockIcon\(it\.type\)\}/, 'palette phải dùng blockIcon');
    assert.match(table, /<span class="type-icon">\$\{blockIcon\(b\.type\)\}/, 'step type-icon phải dùng blockIcon');
    assert.match(detail, /iconEl\.innerHTML = blockIcon\(b\.type\)/, 'detail pdIcon phải dùng blockIcon');
  });
  it('chrome Designer không còn emoji icon', () => {
    assert.doesNotMatch(html, /📋 Nhật ký|⌛|📥|🗑|🕘|📁 Chọn file|✎ Chi tiết|📊 Biến runtime/g, 'chrome còn emoji icon');
    assert.match(html, /<span class="log-title">[\s\S]*?<svg/, 'log title phải dùng SVG');
  });
});

describe('Designer — emojisToSvg (chuyển emoji panel → SVG)', () => {
  it('blockIcon trả SVG cho loại block', () => {
    assert.match(blockIcon('click'), /<svg/, 'blockIcon phải trả SVG');
    assert.match(blockIcon('__unknown__'), /<svg/, 'blockIcon fallback phải là SVG');
    assert.match(blockIcon('click'), /width="16" height="16"/, 'icon phải có width/height mặc định (chống phóng to)');
  });
  it('emojisToSvg thay emoji icon bằng <svg>, giữ text', () => {
    const out = emojisToSvg('⚠ Lỗi 🗑 Xóa ⭐ sao 📋 ▶ ▲');
    assert.ok(out.includes('<svg'), 'phải có SVG');
    assert.doesNotMatch(out, /⚠|🗑|⭐|📋|▶|▲/u, 'emoji icon phải bị thay (gồm ▶ ▲)');
    assert.ok(out.includes('Lỗi') && out.includes('Xóa') && out.includes('sao'), 'giữ text');
  });
  it('emojisToSvg giữ nguyên emoji trong <option>', () => {
    const out = emojisToSvg('<select><option>⚠ Cảnh báo</option></select>');
    assert.match(out, /⚠ Cảnh báo/, 'không được thay emoji trong option');
    assert.doesNotMatch(out, /<option[^>]*><svg/, 'option không chứa svg');
  });
  it('27 panel được interception ở detail', () => {
    const detail = readFileSync(join(ui, 'designer.panels.detail.js'), 'utf8');
    assert.match(detail, /emojisToSvg\(panel\.render\(b, ctx\)\)/, 'detail phải wrap emojisToSvg');
    const vars = readFileSync(join(ui, 'designer.panels.vars.js'), 'utf8');
    const cfg = readFileSync(join(ui, 'designer.panels.config.js'), 'utf8');
    assert.match(vars, /emojisToSvg\(/, 'vars phải dùng emojisToSvg');
    assert.match(cfg, /emojisToSvg\(/, 'config phải dùng emojisToSvg');
  });
  it('toast/banner + log dùng icon SVG (không còn glyph)', () => {
    const notify = readFileSync(join(here, '..', 'src', 'shared', 'notify.js'), 'utf8');
    assert.match(notify, /KIND_ICONS/, 'notify thiếu KIND_ICONS (SVG)');
    assert.match(notify, /paw-toast-icon">\$\{icon\}/, 'toast phải render icon raw');
    assert.doesNotMatch(notify, /paw-toast-icon">\$\{escHtml\(icon\)/, 'không còn escHtml cho icon toast');
    assert.match(notify, /\.paw-toast-icon svg/, 'thiếu CSS svg cho toast');
    assert.match(notify, /CLOSE_SVG/, 'thiếu CLOSE_SVG');
    const dlog = readFileSync(join(ui, 'designer.log.js'), 'utf8');
    assert.match(dlog, /emojisToSvg\(e\.icon\)/, 'log phải convert icon SVG');
    const opt = readFileSync(join(ui, 'options.js'), 'utf8');
    assert.match(opt, /emojisToSvg\(e\.icon\)/, 'options log phải convert icon SVG');
  });
});
