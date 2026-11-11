// ============================================================
// v3.110.1 — Hồi quy NotFoundError khi render gỡ ô đang sửa:
//   "Failed to execute 'remove' ... no longer a child ... moved in a 'blur' event handler"
//   · renderCells bật cờ `replacingCells` trong try/finally khi thay cụm ô
//   · blur của editor bỏ qua khi cờ bật (không commit/render lồng nhau)
//   · gỡ node kiểm tra parentNode (không gọi remove() trần)
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '..', 'src', 'ui', 'sheet.render.js'), 'utf8');

describe('v3.110.1 — render không nổ khi blur editor trong lúc gỡ ô', () => {
  it('có cờ replacingCells', () => {
    assert.match(src, /let replacingCells = false;/);
  });

  it('cờ được bật/tắt trong try/finally quanh lúc thay cụm ô', () => {
    assert.match(src, /replacingCells = true;\s*try \{[\s\S]*?insertAdjacentHTML\("afterbegin", html\);[\s\S]*?\} finally \{\s*replacingCells = false;\s*\}/);
  });

  it('gỡ node kiểm tra parentNode, không dùng remove() trần', () => {
    assert.match(src, /querySelectorAll\("\.cell"\)\.forEach\(el => \{ if \(el\.parentNode\) el\.parentNode\.removeChild\(el\); \}\)/);
    assert.match(src, /querySelectorAll\("\.ants-overlay"\)\.forEach\(el => \{ if \(el\.parentNode\) el\.parentNode\.removeChild\(el\); \}\)/);
    assert.doesNotMatch(src, /forEach\(el => el\.remove\(\)\)/);
  });

  it('blur của editor bỏ qua khi đang thay cụm ô', () => {
    assert.match(src, /input\.addEventListener\("blur", \(\) => \{ if \(!replacingCells\) H\.commitEdit\?\.\(\); \}\)/);
  });
});
