// ============================================================
// Sheet IDE — regression guard Excel 365 (src/ui/sheet.js + sheet.css)
//  1. Marching-ants khi copy/cut: đường viền liên tục + đoạn đứt trắng chạy.
//  2. End mode: End + phím mũi tên → nhảy tới biên khối dữ liệu.
//  3. Fill handle: kéo 4 hướng, copy CẢ định dạng, chuột phải → menu tùy chọn.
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

describe('Sheet IDE — marching-ants (copy/cut)', () => {
  it('dùng keyframes paw-ants (không còn paw-march)', () => {
    assert.match(css, /@keyframes paw-ants/, 'thiếu @keyframes paw-ants');
    assert.doesNotMatch(css, /@keyframes paw-march/, 'paw-march đã bị thay thế');
  });

  it('marquee là MỘT overlay bao quanh cả vùng (không vẽ viền từng ô)', () => {
    assert.match(css, /\.ants-overlay\s*\{[^}]*border:\s*1px solid var\(--accent-blue-d\)/,
      'thiếu khung liên tục màu xanh cho overlay copy');
    assert.match(css, /\.ants-overlay\.cut\s*\{[^}]*border-color:\s*var\(--accent-amber\)/,
      'thiếu khung cam cho overlay cut');
    assert.match(css, /\.ants-overlay::after/, 'thiếu pseudo-element ants cho overlay');
    assert.match(css, /repeating-linear-gradient\(90deg, #fff/, 'thiếu đoạn đứt trắng ngang');
    assert.match(css, /repeating-linear-gradient\(0deg,\s+#fff/, 'thiếu đoạn đứt trắng dọc');
    assert.doesNotMatch(css, /\.cell\.copied::after/, 'không được vẽ ants trên từng ô');
    assert.doesNotMatch(css, /\.cell\.cut::after/, 'không được vẽ ants trên từng ô (cut)');
  });

  it('renderCells dựng overlay .ants-overlay cho vùng copy/cut', () => {
    assert.match(js, /class="ants-overlay \$\{kind\}"/, 'thiếu dựng overlay ants');
    assert.match(js, /querySelectorAll\("\.ants-overlay"\)\.forEach/, 'thiếu dọn overlay cũ khi re-render');
    assert.match(js, /const marquee = state\.cutRange \|\| state\.copyRange/, 'thiếu xác định vùng marquee');
  });
});

describe('Sheet IDE — Ctrl+D / Ctrl+R (Fill Down / Fill Right)', () => {
  it('keydown bắt Ctrl+D và Ctrl+R', () => {
    assert.match(js, /if \(k === "d" && !shift\) \{ e\.preventDefault\(\); if \(!s\.isDoc\) fillSelectionFromTop\(\); return; \}/,
      'thiếu Ctrl+D → fillSelectionFromTop');
    assert.match(js, /if \(k === "r" && !shift\) \{ e\.preventDefault\(\); if \(!s\.isDoc\) fillSelectionFromLeft\(\); return; \}/,
      'thiếu Ctrl+R → fillSelectionFromLeft');
  });

  it('luôn copy (mode "copy"), không kéo series', () => {
    assert.match(js, /function fillSelectionFromTop\(\)/, 'thiếu fillSelectionFromTop');
    assert.match(js, /function fillSelectionFromLeft\(\)/, 'thiếu fillSelectionFromLeft');
    assert.match(js, /dir: "down" \},\s*"copy"\s*\)/, 'Fill Down phải dùng mode copy');
    assert.match(js, /dir: "right" \},\s*"copy"\s*\)/, 'Fill Right phải dùng mode copy');
  });
});

describe('Sheet IDE — F4 đổi kiểu tham chiếu', () => {
  it('có cycleRefAtCursor + cycleRefInInput + hook F4', () => {
    assert.match(js, /function cycleRefAtCursor\(text, cursor\)/, 'thiếu cycleRefAtCursor');
    assert.match(js, /function cycleRefInInput\(input\)/, 'thiếu cycleRefInInput');
    assert.match(js, /if \(e\.key === "F4"\)/, 'thiếu hook F4');
  });

  it('chu trình đúng thứ tự Excel A1 → $A$1 → A$1 → $A1', () => {
    assert.match(js, /colAbs = true; rowAbs = true; \}/, 'thiếu nhánh A1→$A$1');
    assert.match(js, /colAbs = false; rowAbs = true; \}/, 'thiếu nhánh $A$1→A$1');
    assert.match(js, /colAbs = true; rowAbs = false; \}/, 'thiếu nhánh A$1→$A1');
    assert.match(js, /colAbs = false; rowAbs = false; \}/, 'thiếu nhánh $A1→A1');
  });
});

describe('Sheet IDE — End mode', () => {
  it('state có endMode', () => {
    assert.match(js, /endMode:\s*false/, 'thiếu state.endMode');
  });

  it('End bật/tắt chế độ; mũi tên gọi jumpToEdge', () => {
    assert.match(js, /state\.endMode = !state\.endMode/, 'End phải bật/tắt endMode');
    assert.match(js, /const arrowMove = \(dr, dc\) => \{/, 'thiếu arrowMove');
    assert.match(js, /jumpToEdge\(s, focus\.r, focus\.c, dr, dc\)/, 'End mode phải dùng jumpToEdge');
    assert.match(js, /ArrowUp": e\.preventDefault\(\); arrowMove\(-1, 0\)/, 'ArrowUp phải qua arrowMove');
  });

  it('phím khác tắt endMode', () => {
    assert.match(js, /state\.endMode && \(ctrl \|\| \(e\.key !== "End" && !e\.key\.startsWith\("Arrow"\)\)\)/,
      'thiếu logic tắt endMode khi nhấn phím khác');
  });

  it('Ctrl+Arrow / Ctrl+End tắt endMode (không giữ chế độ ảo)', () => {
    // End mode chỉ sống với End / phím mũi tên trần; mọi tổ hợp Ctrl tắt nó.
    assert.match(js, /state\.endMode && \(ctrl \|\|/,
      'Ctrl+Arrow phải tắt endMode trước khi xử lý nhánh Ctrl');
  });
});

describe('Sheet IDE — fill handle Excel', () => {
  it('applyFill nhận mode + copy định dạng nguồn', () => {
    assert.match(js, /function applyFill\(src, tgt, mode = "auto"\)/, 'applyFill phải nhận mode');
    assert.match(js, /applyFormatAt\(r, c, srcR, srcC\)/, 'fill phải copy định dạng');
    assert.match(js, /mode === "copy" \|\| mode === "format" \|\| mode === "noformat"/, 'thiếu xử lý mode');
  });

  it('kéo 4 hướng qua fillPreviewFromPoint', () => {
    assert.match(js, /function fillPreviewFromPoint\(s, src, clientX, clientY\)/, 'thiếu fillPreviewFromPoint');
    assert.match(js, /dir: "down"/, 'thiếu hướng down');
    assert.match(js, /dir: "left"/, 'thiếu hướng left');
  });

  it('chuột phải kéo fill-handle → menu tùy chọn', () => {
    assert.match(js, /e\.button === 2/, 'thiếu nhánh chuột phải trên fill-handle');
    assert.match(js, /function showFillOptionsAt\(src, tgt, x, y\)/, 'thiếu showFillOptionsAt');
    assert.match(js, /cmd: "fillCopy"/, 'thiếu lệnh fillCopy');
    assert.match(js, /cmd: "fillSeries"/, 'thiếu lệnh fillSeries');
    assert.match(js, /case "fillCopy":/, 'thiếu dispatch fillCopy');
  });

  it('fill vẫn copy công thức có điều chỉnh tham chiếu', () => {
    assert.match(js, /adjustFormula\(raw, r - srcR, c - srcC\)/, 'fill phải điều chỉnh tham chiếu công thức');
  });
});
