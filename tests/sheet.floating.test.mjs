// ============================================================
// Sheet IDE — P16: Floating drag/resize cho chart + picture (v3.102.0).
// Kiểm tra pure helpers của sheet.floating.js + UI wiring.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  applyDragDelta,
  applyResizeDelta,
  floatDx,
  floatDy,
  floatingHandlesHtml
} from '../src/ui/sheet.floating.js';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

describe('P16 · floating helpers thuần', () => {
  it('applyDragDelta: cộng dồn + chuẩn hóa zoom', () => {
    const obj = {};
    applyDragDelta(obj, 10, 20, 1);
    assert.equal(obj.dx, 10);
    assert.equal(obj.dy, 20);
    applyDragDelta(obj, 10, 0, 2); // zoom 2 → 10px màn hình = 5px model
    assert.equal(obj.dx, 15);
    assert.equal(obj.dy, 20);
    applyDragDelta(obj, -15, -20, 1);
    assert.equal(obj.dx, 0);
    assert.equal(obj.dy, 0);
  });

  it('applyDragDelta: dx/dy thiếu mặc định 0', () => {
    const obj = { w: 100 };
    applyDragDelta(obj, 5, -3, 1);
    assert.equal(obj.dx, 5);
    assert.equal(obj.dy, -3);
  });

  it('applyResizeDelta: e/s mở rộng, mép tây/bắc đứng yên', () => {
    const obj = { w: 100, h: 80, dx: 0, dy: 0 };
    applyResizeDelta(obj, 'e', 20, 0, 1);
    assert.equal(obj.w, 120);
    assert.equal(obj.h, 80);
    assert.equal(obj.dx, 0);
    applyResizeDelta(obj, 's', 0, 10, 1);
    assert.equal(obj.h, 90);
    assert.equal(obj.dy, 0);
    applyResizeDelta(obj, 'se', 10, 10, 1);
    assert.equal(obj.w, 130);
    assert.equal(obj.h, 100);
  });

  it('applyResizeDelta: w/n dịch dx/dy để mép đối diện đứng yên', () => {
    const obj = { w: 100, h: 80, dx: 10, dy: 5 };
    applyResizeDelta(obj, 'w', 20, 0, 1); // kéo tây sang tây 20px
    assert.equal(obj.w, 80);
    assert.equal(obj.dx, 30);
    applyResizeDelta(obj, 'n', 0, 10, 1);
    assert.equal(obj.h, 70);
    assert.equal(obj.dy, 15);
  });

  it('applyResizeDelta: nw kết hợp + zoom 2', () => {
    const obj = { w: 200, h: 160, dx: 0, dy: 0 };
    applyResizeDelta(obj, 'nw', 40, 40, 2, 24, 24); // 40px màn hình = 20px model
    assert.equal(obj.w, 180);
    assert.equal(obj.h, 140);
    assert.equal(obj.dx, 20);
    assert.equal(obj.dy, 20);
  });

  it('applyResizeDelta: clamp min — mép phải/dưới vẫn khớp chuột', () => {
    const obj = { w: 100, h: 80, dx: 10, dy: 5 };
    applyResizeDelta(obj, 'w', 200, 0, 1, 120, 80); // kéo quá xa
    assert.equal(obj.w, 120); // min chart
    assert.equal(obj.dx + obj.w, 110); // mép đông bất động (10 + 100)
    applyResizeDelta(obj, 'n', 0, 100, 1, 120, 80);
    assert.equal(obj.h, 80);
    assert.equal(obj.dy + obj.h, 85); // bottom edge giữ nguyên (dy 5 + h 80)
  });

  it('applyResizeDelta: min mặc định 24 cho picture', () => {
    const obj = { w: 30, h: 30, dx: 0, dy: 0 };
    applyResizeDelta(obj, 'nw', 100, 100, 1);
    assert.equal(obj.w, 24);
    assert.equal(obj.h, 24);
  });

  it('floatingHandlesHtml: đủ 8 handle', () => {
    const html = floatingHandlesHtml();
    assert.equal((html.match(/data-handle=/g) || []).length, 8);
    for (const h of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) {
      assert.match(html, new RegExp(`fh-${h}" data-handle="${h}"`));
    }
  });

  it('floatDx/floatDy: mặc định 0 khi thiếu', () => {
    assert.equal(floatDx({}), 0);
    assert.equal(floatDy({}), 0);
    assert.equal(floatDx({ dx: 12.5 }), 12.5);
    assert.equal(floatDy({ dy: '7' }), 7);
  });
});

describe('P16 · floating UI wiring', () => {
  it('sheet.js import module floating', () => {
    assert.match(read('sheet.js'), /import "\.\/sheet\.floating\.js"/);
  });

  it('charts: dx/dy khi insert + render + wireFloating', () => {
    const charts = read('sheet.charts.js');
    assert.match(charts, /dx: 0,\s*dy: 0/, 'insertChart phải khởi tạo dx/dy');
    assert.match(charts, /floatDx\(ch\) \* zoom/, 'render phải áp dụng độ lệch');
    assert.match(charts, /floatingHandlesHtml\(\)/, 'render handle khi chọn');
    assert.match(charts, /wireFloating\(\{/, 'phải wire kéo thả');
    assert.match(charts, /minW: 120/, 'chart min 120');
    assert.match(charts, /minH: 80/, 'chart min 80');
    assert.match(charts, /histMove: "Di chuyển biểu đồ"/, 'nhãn undo move');
    assert.match(charts, /histResize: "Đổi kích thước biểu đồ"/, 'nhãn undo resize');
    assert.match(charts, /blockIfProtected/, 'giữ guard bảo vệ sheet');
  });

  it('pictures: dx/dy khi add + render + wireFloating', () => {
    const pictures = read('sheet.pictures.js');
    assert.match(pictures, /dx: 0,\s*dy: 0/, 'addPicture phải khởi tạo dx/dy');
    assert.match(pictures, /floatDx\(pic\) \* zoom/, 'render phải áp dụng độ lệch');
    assert.match(pictures, /floatingHandlesHtml\(\)/, 'render handle khi chọn');
    assert.match(pictures, /wireFloating\(\{/, 'phải wire kéo thả');
    assert.match(pictures, /histMove: "Di chuyển ảnh"/, 'nhãn undo move ảnh');
  });

  it('CSS: 8 handle + cursor move trên box', () => {
    const css = read('sheet.css');
    assert.match(css, /\.fh-nw\s*\{[^}]*cursor:\s*nwse-resize/, 'handle nw');
    assert.match(css, /\.fh-se\s*\{[^}]*cursor:\s*nwse-resize/, 'handle se');
    assert.match(css, /\.fh-ne\s*\{[^}]*cursor:\s*nesw-resize/, 'handle ne');
    assert.match(css, /\.fh-sw\s*\{[^}]*cursor:\s*nesw-resize/, 'handle sw');
    assert.match(css, /\.fh-n\s*\{[^}]*cursor:\s*ns-resize/, 'handle n');
    assert.match(css, /\.fh-e\s*\{[^}]*cursor:\s*ew-resize/, 'handle e');
    assert.match(css, /\.chart-box\s*\{[^}]*cursor:\s*move/, 'chart-box move');
    assert.match(css, /\.picture-box\s*\{[^}]*cursor:\s*move/, 'picture-box move');
  });
});
