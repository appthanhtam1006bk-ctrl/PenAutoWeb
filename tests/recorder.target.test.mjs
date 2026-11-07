// ============================================================
// v3.108.0 — Recorder/Bắt đầu đích: chọn tab đích thuần
//   Lỗi gốc: SW bị Chrome cho ngủ khi Designer là tab active →
//   refreshActiveTab() trả null → chrome.tabs.get(null) ném lỗi,
//   Ghi/Bắt đầu không tìm được tab web.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { isUsableTabUrl, pickUsableTab } from '../src/platform/chrome/tabTarget.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

describe('v3.108 · tabTarget (thuần)', () => {
  it('isUsableTabUrl lọc trang nội bộ, nhận http/https/file', () => {
    for (const u of [
      'chrome-extension://abc/src/ui/designer.html',
      'chrome://settings', 'edge://settings', 'about:blank',
      'devtools://x', 'view-source:https://a', 'chrome-search://local'
    ]) assert.equal(isUsableTabUrl(u), false, u);
    for (const u of ['https://example.com', 'http://127.0.0.1:1/a', 'file:///c:/a.html', 'ftp://x']) {
      assert.equal(isUsableTabUrl(u), true, u);
    }
    assert.equal(isUsableTabUrl(''), false);
    assert.equal(isUsableTabUrl(null), false);
  });

  it('không có tab / mảng rỗng → null', () => {
    assert.equal(pickUsableTab([]), null);
    assert.equal(pickUsableTab(null), null);
    assert.equal(pickUsableTab(undefined), null);
    assert.equal(pickUsableTab([{ id: 1, url: 'chrome://x' }]), null);
    assert.equal(pickUsableTab([{ id: 'x', url: 'https://a' }]), null, 'id không nguyên → bỏ');
  });

  it('preferredId còn sống được ưu tiên (tab đã nhớ)', () => {
    const tabs = [
      { id: 2, url: 'https://a', active: true, lastAccessed: 900 },
      { id: 5, url: 'https://b', lastAccessed: 100 }
    ];
    assert.equal(pickUsableTab(tabs, 5), 5);
  });

  it('preferredId chết → tab web active → lastAccessed → đầu tiên', () => {
    assert.equal(pickUsableTab([
      { id: 2, url: 'https://a', active: true, lastAccessed: 100 },
      { id: 5, url: 'https://b', active: false, lastAccessed: 900 }
    ], 99), 2, 'active thắng lastAccessed');

    assert.equal(pickUsableTab([
      { id: 2, url: 'https://a', lastAccessed: 100 },
      { id: 5, url: 'https://b', lastAccessed: 900 },
      { id: 6, url: 'chrome-extension://e', lastAccessed: 999 }
    ], null), 5, 'lastAccessed lớn nhất, bỏ tab extension');

    assert.equal(pickUsableTab([
      { id: 2, url: 'https://a' },
      { id: 5, url: 'https://b' }
    ], null), 2, 'không có lastAccessed → tab đầu');
  });

  it('background dùng helper + nhớ tab qua storage.session', () => {
    const bg = read('src/background.js');
    assert.match(bg, /import \{ isUsableTabUrl, pickUsableTab \} from "\.\/platform\/chrome\/tabTarget\.js"/);
    assert.match(bg, /const ACTIVE_TAB_KEY = STORAGE_KEYS\.ACTIVE_TAB/);
    assert.match(bg, /chrome\.storage\.session\.set\(\{ \[ACTIVE_TAB_KEY\]: activeTabId \}\)/);
    assert.match(bg, /async function restoreActiveTab\(\)/);
    assert.match(bg, /restoreActiveTab\(\)\.catch\(\(\) => \{\}\)/);
    assert.match(bg, /const picked = pickUsableTab\(all, activeTabId\)/);
    assert.doesNotMatch(bg, /function isUsableTabUrl\(url\)/, 'không còn bản sao cục bộ');
    assert.match(read('src/shared/constants.js'), /ACTIVE_TAB:\s+"paw:activeTab"/);
  });

  it('REC_START chặn tabId không nguyên + dọn phiên khi arm thất bại', () => {
    const bg = read('src/background.js');
    assert.match(bg, /let tabId = Number\(msg\.tabId\);\s*\n\s*if \(!Number\.isInteger\(tabId\) \|\| tabId <= 0\) tabId = await refreshActiveTab\(\)/);
    assert.match(bg, /Chưa có tab web nào để ghi/);
    assert.match(bg, /if \(!armed\) \{[\s\S]{0,220}recSession = null;[\s\S]{0,120}await recPersist\(\);[\s\S]{0,220}Không ghi được trên tab này/);
  });

  it('Dừng ngay sau khi gõ: content flush input + SW ghép vào phiên', () => {
    const content = read('src/content/recorder.js');
    assert.match(content, /const pendingEls = new Set\(\)/);
    assert.match(content, /pendingEls\.add\(el\)/);
    assert.match(content, /function takePending\(el\)/);
    assert.match(content, /return \{ recording: false, flushed \}/);
    assert.match(content, /for \(const el of Array\.from\(pendingEls\)\)/);

    const bg = read('src/background.js');
    assert.match(bg, /resp\.value\.flushed/);
    assert.match(bg, /sess\.events\.push\(\{[\s\S]{0,160}kind: ev\.kind/);
    assert.match(bg, /sess\.count = sess\.events\.length/);
    // rec.stop phải chạy TRƯỚC khi xoá recSession (để còn flush)
    const stopIdx = bg.indexOf('if (msg.type === MSG.REC_STOP)');
    const clearIdx = bg.indexOf('recSession = null;', stopIdx);
    const sendIdx = bg.indexOf('cmd: "rec.stop"', stopIdx);
    assert.ok(stopIdx >= 0 && sendIdx > stopIdx && clearIdx > sendIdx, 'REC_STOP: flush trước, xoá phiên sau');
  });
});
