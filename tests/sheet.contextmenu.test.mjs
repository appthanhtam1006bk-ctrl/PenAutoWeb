// ============================================================
// Sheet IDE — regression guard CONTEXT MENU + MINI TOOLBAR (Excel 365)
//  src/ui/sheet.js + sheet.css
//  1. Mini toolbar: hiện cùng menu chuột phải, ẩn cùng menu, tái dùng
//     hàm định dạng hiện có (không nhân bản logic).
//  2. Menu hỗ trợ mục `hidden` (ẩn có điều kiện) — không lệch chỉ số
//     binding sự kiện so với DOM.
//  3. "Chọn từ danh sách" (Pick From Drop-down List) khi ô có validation list.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const uiDir = join(here, '..', 'src', 'ui');
// Sheet IDE đã tách module (sheet.js + sheet.core.js + ...) → guard quét mọi file sheet*.js.
const js = readdirSync(uiDir).filter(f => /^sheet.*\.js$/.test(f)).sort()
  .map(f => readFileSync(join(uiDir, f), 'utf8')).join('\n');
const css = readFileSync(join(here, '..', 'src', 'ui', 'sheet.css'), 'utf8');

describe('Sheet IDE — Excel mini toolbar', () => {
  it('định nghĩa + dựng mini toolbar', () => {
    assert.match(js, /function ensureMiniToolbar\(\)/, 'thiếu ensureMiniToolbar');
    assert.match(js, /function showMiniToolbar\(x, y\)/, 'thiếu showMiniToolbar');
    assert.match(js, /function hideMiniToolbar\(\)/, 'thiếu hideMiniToolbar');
    assert.match(js, /function refreshMiniToolbar\(\)/, 'thiếu refreshMiniToolbar');
    assert.match(js, /renderMiniToolbar\(_miniEl\)/, 'thiếu render từ Command Registry');
  });

  it('hiện cùng menu chuột phải và ẩn cùng menu', () => {
    assert.match(js, /gridScroll\.addEventListener\("contextmenu"[\s\S]*?showMiniToolbar\(e\.clientX, e\.clientY\);\s*showContextMenu\(e\.clientX, e\.clientY, buildCellContextItems\(\)\)/,
      'mini toolbar phải hiện ngay trước menu ô');
    assert.match(js, /function hideContextMenu\(\) \{[\s\S]*?hideMiniToolbar\(\);/,
      'ẩn menu phải ẩn luôn mini toolbar');
  });

  it('bấm nút trong mini toolbar không đóng menu (mousedown exclusion)', () => {
    assert.match(js, /e\.target\.closest\("#miniToolbar"\)\) return;/,
      'thiếu loại trừ #miniToolbar khi click-away');
  });

  it('tái dùng hàm định dạng hiện có (không nhân bản)', () => {
    const start = js.indexOf('// ⭐ P7b: mini toolbar');
    const block = js.slice(start, start + 6000);
    assert.match(block, /toggleFormatBool\("bold"\)/, 'bold phải gọi toggleFormatBool');
    assert.match(block, /openColorPopup\("text", btn, applyFontColor\)/, 'màu chữ phải gọi openColorPopup');
    assert.match(block, /openExcelBorderGallery\(btn\)/, 'viền phải gọi openExcelBorderGallery');
    assert.match(block, /applyFormat\(\{ align: "center" \}\)/, 'căn giữa phải gọi applyFormat');
  });

  it('CSS có .mini-toolbar / .mini-btn / .mini-sep', () => {
    assert.match(css, /\.mini-toolbar\s*\{[^}]*position:\s*fixed/, 'thiếu .mini-toolbar fixed');
    assert.match(css, /\.mini-toolbar\[hidden\]\s*\{\s*display:\s*none !important/, 'thiếu ẩn mini-toolbar');
    assert.match(css, /\.mini-btn\s*\{/, 'thiếu .mini-btn');
    assert.match(css, /\.mini-btn\.active\s*\{/, 'thiếu trạng thái active');
    assert.match(css, /\.mini-sep\s*\{/, 'thiếu .mini-sep');
  });
});

describe('Sheet IDE — context menu hỗ trợ mục hidden', () => {
  it('bỏ qua item hidden khi render (menu chính + submenu)', () => {
    const main = js.slice(js.indexOf('function showContextMenu'), js.indexOf('function hideContextMenu'));
    assert.match(main, /if \(it\.hidden\) continue;/, 'showContextMenu phải bỏ qua item hidden');
    const sub = js.slice(js.indexOf('function renderSubmenuItems'), js.indexOf('function positionSubmenu'));
    assert.match(sub, /if \(it\.hidden\) continue;/, 'renderSubmenuItems phải bỏ qua item hidden');
  });

  it('flatItems loại cả item hidden (không lệch index binding)', () => {
    assert.match(js, /const flatItems = items\.filter\(it => !it\.sep && !it\.hidden\)/,
      'flatItems phải loại item hidden');
  });
});

describe('Sheet IDE — Chọn từ danh sách (Pick From Drop-down List)', () => {
  it('thêm mục khi ô có validation list', () => {
    assert.match(js, /const hasListDropdown = !!valObj && valObj\.type === "list"/, 'thiếu cờ hasListDropdown');
    assert.match(js, /label: "Chọn từ danh sách", cmd: "pickDropdown", hidden: !hasListDropdown/, 'thiếu mục menu pickDropdown');
  });

  it('dispatch mở dropdown validation', () => {
    assert.match(js, /case "pickDropdown":[\s\S]*?showValidationDropdown\(r, c, rect\.left, rect\.bottom \+ 2\)/,
      'thiếu dispatch pickDropdown');
  });
});

describe('Sheet IDE — mini toolbar không đè context menu', () => {
  it('toolbar đặt TRÊN menu; thiếu chỗ thì đẩy menu xuống', () => {
    assert.match(js, /let _top = _mr\.top - _th - 6/, 'phải đặt mini toolbar phía trên menu');
    assert.match(js, /const _newTop = 4 \+ _th \+ 6/, 'phải đẩy menu xuống khi thiếu chỗ phía trên');
  });
});

describe('Sheet IDE — context menu Excel 365 (v3.21)', () => {
  it('có bộ icon SVG đơn sắc CTX_ICONS', () => {
    assert.match(js, /const CTX_ICONS = \(\(\) => \{/, 'thiếu CTX_ICONS');
    assert.match(js, /viewBox="0 0 16 16"/, 'icon phải là SVG 16×16');
  });

  it('Paste Options là hàng icon inline (Excel 2021)', () => {
    assert.match(js, /inline: pasteInline/, 'Paste Options phải là hàng icon inline');
    assert.match(js, /if \(items\.grid\)/, 'renderSubmenuItems vẫn hỗ trợ grid');
    assert.match(js, /case "pasteValues": doPasteSpecial\("values"\)/, 'thiếu dispatch pasteValues');
    assert.match(js, /case "pasteTranspose": doPasteSpecial\("values\+transpose"\)/, 'thiếu dispatch pasteTranspose');
  });

  it('nhóm mục theo Excel 365', () => {
    for (const label of ['"Chèn"', '"Xóa"', '"Định dạng ô…"', '"Sắp xếp"', '"Lọc"', '"Bảng tính"', '"Thông tin ô…"']) {
      assert.ok(js.includes('label: ' + label), 'thiếu nhóm ' + label);
    }
  });

  it('CSS có lưới Paste Options', () => {
    assert.match(css, /\.ctx-grid-inner\s*\{[^}]*grid-template-columns/, 'thiếu .ctx-grid-inner grid');
    assert.match(css, /\.ctx-grid-item\s*\{/, 'thiếu .ctx-grid-item');
    assert.match(css, /\.ctx-grid-icon\s*\{/, 'thiếu .ctx-grid-icon');
  });
});
