// ============================================================
// Designer — Settings sync (guard wiring)
// Vì designer.js là entry auto-init (chạy init() khi import), kiểm tra
// TĨNH: đảm bảo bindSettingsSync() được GỌI trong init và handler áp đúng
// logCap + autoScroll. Hồi quy cho v3.32.0 (nối dây bindSettingsSync).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '..', 'src', 'ui', 'designer.js'), 'utf8');

describe('Designer — settings sync wiring', () => {
  it('init() gọi bindSettingsSync() (cạnh bindStorageSync)', () => {
    assert.match(src, /bindStorageSync\(\);\s*\n\s*bindSettingsSync\(\);/,
      'bindSettingsSync phải được gọi trong init');
  });

  it('handler đăng ký chrome.storage.onChanged + lọc area/SETTINGS_KEY', () => {
    const start = src.indexOf('function bindSettingsSync');
    assert.ok(start >= 0, 'thiếu bindSettingsSync');
    const fn = src.slice(start, start + 700);
    assert.match(fn, /chrome\.storage\.onChanged\.addListener/);
    assert.match(fn, /area !== "local"/);
    assert.match(fn, /changes\[SETTINGS_KEY\]/);
  });

  it('handler áp logCap + autoScroll + renderLog', () => {
    const start = src.indexOf('function bindSettingsSync');
    const fn = src.slice(start, start + 700);
    assert.match(fn, /setMaxLogLines\(s\.logCap\)/);
    assert.match(fn, /state\.logAutoScroll = s\.autoScroll/);
    assert.match(fn, /renderLog\(\)/);
  });

  it('loadAndApplySettings vẫn được gọi trong init (nạp lần đầu)', () => {
    assert.match(src, /await loadAndApplySettings\(\);/);
  });

  it('SETTINGS_KEY khớp giữa designer.core và options', () => {
    const core = readFileSync(join(here, '..', 'src', 'ui', 'designer.core.js'), 'utf8');
    const opts = readFileSync(join(here, '..', 'src', 'ui', 'options.js'), 'utf8');
    assert.match(core, /SETTINGS_KEY = "paw:settings"/);
    assert.match(opts, /SETTINGS_KEY = "paw:settings"/);
  });
});
