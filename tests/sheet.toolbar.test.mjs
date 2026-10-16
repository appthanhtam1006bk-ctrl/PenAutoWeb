// ============================================================
// Sheet IDE — regression guard cho toolbar (src/ui/sheet.js)
// Bắt lỗi tái phát 2 bug:
//  1. Nút Dán/Cắt/Sao chép trên toolbar phải ủy quyền doPaste/doCut/doCopy.
//     Handler cũ gọi getCellAt(s, …)/setCellAt(s, …) — sai tham số (phải là
//     s.cells) → copy ra rỗng, cut/paste ghi sai object → nút vô hiệu.
//  2. initColorButtons KHÔNG được gắn click lên input.parentElement — parent
//     là cả .rg-row chứa fmtClear/fmtPainter/btnFontColor → mọi click trong
//     hàng lại mở popup "Màu nền".
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const uiDir = join(here, '..', 'src', 'ui');
// Sheet IDE đã tách module (sheet.js + sheet.core.js + ...) → guard quét mọi file sheet*.js.
const src = readdirSync(uiDir).filter(f => /^sheet.*\.js$/.test(f)).sort()
  .map(f => readFileSync(join(uiDir, f), 'utf8')).join('\n');

describe('Sheet IDE — toolbar Clipboard', () => {
  it('btnPaste/btnCut/btnCopy ủy quyền doPaste/doCut/doCopy', () => {
    assert.ok(src.includes('if (btnPaste) btnPaste.addEventListener("click", () => doPaste());'),
      'btnPaste phải gọi doPaste()');
    assert.ok(src.includes('if (btnCut) btnCut.addEventListener("click", () => doCut());'),
      'btnCut phải gọi doCut()');
    assert.ok(src.includes('if (btnCopy) btnCopy.addEventListener("click", () => doCopy());'),
      'btnCopy phải gọi doCopy()');
  });

  it('không còn getCellAt(s, / setCellAt(s, (truyền sheet thay vì cells)', () => {
    assert.doesNotMatch(src, /getCellAt\(s[,\)]/,
      'getCellAt phải nhận s.cells, không phải sheet object');
    assert.doesNotMatch(src, /setCellAt\(s[,\)]/,
      'setCellAt phải nhận s.cells, không phải sheet object');
  });
});

describe('Sheet IDE — popup màu (initColorButtons)', () => {
  it('wrap() không gắn click lên parentElement (tránh mở popup màu nền sai nút)', () => {
    const start = src.indexOf('const wrap = (input, kind)');
    const end = src.indexOf('wrap(fontInput');
    assert.ok(start >= 0 && end > start, 'không tìm thấy block wrap()');
    const block = src.slice(start, end);
    assert.doesNotMatch(block, /parentElement\.addEventListener/,
      'wrap() không được bind click lên input.parentElement');
    assert.doesNotMatch(block, /openColorPopup/,
      'wrap() không được tự mở popup (do split button xử lý)');
  });
});
