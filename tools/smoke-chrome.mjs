#!/usr/bin/env node
// ============================================================
// PenAutoWeb — tool: smoke-chrome
// Smoke test trên CHROME/CHROMIUM THẬT: nạp extension (unpacked), rồi qua CDP
// xác nhận:
//   1) extension nạp được (service worker src/background.js)
//   2) content script inject (đọc window.__PenAutoWeb ở isolated world)
//   3) trang Designer (extension page) nạp đủ module graph
//   4) chrome.scripting.executeScript(files) chạy được
//   (offscreen: chỉ báo cáo — headless có thể không hỗ trợ)
//   node tools/smoke-chrome.mjs
//
// Cần: Chrome/Chromium cho phép `--load-extension` (Chrome for Testing /
// Playwright Chromium / Chromium). Đặt $CHROME_PATH nếu không tự dò được.
// KHÔNG nằm trong `verify`/CI (phụ thuộc trình duyệt cục bộ).
// ============================================================
import { spawn, execFileSync } from 'node:child_process';
import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = 9331;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const cands = [];
  const pw = path.join(os.homedir(), 'AppData', 'Local', 'ms-playwright');
  try {
    for (const d of fs.readdirSync(pw)) {
      if (d.startsWith('chromium-')) cands.push(path.join(pw, d, 'chrome-win64', 'chrome.exe'));
    }
  } catch {}
  cands.push(
    'C:\\Program Files\\Google\\Chrome for Testing\\chrome.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/chromium', '/usr/bin/google-chrome'
  );
  return cands.find((p) => fs.existsSync(p)) || null;
}

const CHROME = findChrome();
if (!CHROME) { console.log('[smoke-chrome] SKIP — không tìm thấy Chrome/Chromium (đặt $CHROME_PATH).'); process.exit(0); }
console.log('[smoke-chrome] Chrome:', CHROME);

const srv = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><html><body><h1>hello</h1></body></html>'); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const webPort = srv.address().port;

const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'paw-smoke-'));
const proc = spawn(CHROME, [
  `--load-extension=${ROOT}`, `--disable-extensions-except=${ROOT}`,
  `--user-data-dir=${udd}`, `--remote-debugging-port=${PORT}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--headless=new',
  '--disable-features=DisableLoadExtensionCommandLineSwitch',
  `http://127.0.0.1:${webPort}/`,
], { stdio: 'ignore' });

const getJson = async (u) => (await fetch(u)).json();
function connect(wsUrl) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(wsUrl); let id = 0; const pending = new Map(); const on = {};
    ws.onopen = () => res({
      send(method, params = {}) { return new Promise((rs, rj) => { const mid = ++id; pending.set(mid, { rs, rj }); ws.send(JSON.stringify({ id: mid, method, params })); }); },
      on(ev, fn) { (on[ev] = on[ev] || []).push(fn); },
      close() { try { ws.close(); } catch {} },
    });
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rj(new Error(JSON.stringify(m.error))) : p.rs(m.result); } else if (m.method) (on[m.method] || []).forEach((fn) => fn(m.params)); };
    ws.onerror = () => rej(new Error('ws error'));
  });
}

const results = {};
try {
  for (let i = 0; i < 60; i++) { try { await getJson(`http://127.0.0.1:${PORT}/json/version`); break; } catch { await sleep(250); } }
  let targets = [];
  for (let i = 0; i < 25; i++) { targets = await getJson(`http://127.0.0.1:${PORT}/json/list`); if (targets.some((t) => String(t.url).includes('/src/background.js'))) break; await sleep(300); }
  const sw = targets.find((t) => String(t.url).includes('/src/background.js'));
  const extId = sw ? sw.url.split('/')[2] : null;
  results.extensionLoaded = !!extId;

  // content script (isolated world)
  const pg = await (await fetch(`http://127.0.0.1:${PORT}/json/new?http://127.0.0.1:${webPort}/`, { method: 'PUT' })).json();
  await sleep(1500);
  {
    const s = await connect(pg.webSocketDebuggerUrl);
    const ctxs = []; s.on('Runtime.executionContextCreated', (p) => ctxs.push(p.context));
    await s.send('Runtime.enable'); await sleep(800);
    const iso = ctxs.find((c) => String(c.origin || '').startsWith('chrome-extension://'));
    if (iso) {
      const r = await s.send('Runtime.evaluate', { expression: 'window.__PenAutoWeb && window.__PenAutoWeb.version', contextId: iso.id, returnByValue: true });
      results.contentScriptVersion = r && r.result && r.result.value;
    }
    s.close();
  }

  // designer page (extension page module graph)
  if (extId) {
    const created = await (await fetch(`http://127.0.0.1:${PORT}/json/new?chrome-extension://${extId}/src/ui/designer.html`, { method: 'PUT' })).json();
    await sleep(1500);
    const s = await connect(created.webSocketDebuggerUrl); await s.send('Runtime.enable');
    const r = await s.send('Runtime.evaluate', { expression: 'JSON.stringify({ ribbon: !!document.querySelector(".ribbon"), ver: window.__PAW_DESIGNER_VERSION || null })', returnByValue: true });
    results.designer = r && r.result && JSON.parse(r.result.value);
    s.close();
  }

  // executeScript(files) + offscreen via SW
  if (sw) {
    const s = await connect(sw.webSocketDebuggerUrl); await s.send('Runtime.enable');
    const r1 = await s.send('Runtime.evaluate', { expression: `(async () => {
      const tabs = await chrome.tabs.query({}); const t = tabs.find(x => x.url && x.url.startsWith('http://127.0.0.1:'));
      if (!t) return 'no tab';
      try { await chrome.scripting.executeScript({ target: { tabId: t.id, frameIds: [0] }, files: ['src/content/namespace.js','src/content/selector.js','src/content/actions.js','src/content/bootstrap.js'] }); return 'ok'; }
      catch (e) { return 'FAIL: ' + e.message; }
    })()`, awaitPromise: true, returnByValue: true });
    results.executeScript = r1 && r1.result && r1.result.value;
    const r2 = await s.send('Runtime.evaluate', { expression: `(async () => {
      try { if (await chrome.offscreen.hasDocument()) await chrome.offscreen.closeDocument();
        await chrome.offscreen.createDocument({ url: chrome.runtime.getURL('offscreen.html'), reasons: ['BLOBS'], justification: 'smoke' });
        const ok = await chrome.offscreen.hasDocument(); await chrome.offscreen.closeDocument(); return 'ok: ' + ok;
      } catch (e) { return 'FAIL: ' + e.message; }
    })()`, awaitPromise: true, returnByValue: true });
    results.offscreen = r2 && r2.result && r2.result.value;
    s.close();
  }
} finally {
  try { execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {}
  try { proc.kill(); } catch {}
  srv.close();
  try { fs.rmSync(udd, { recursive: true, force: true }); } catch {}
}

console.log('[smoke-chrome] extensionLoaded:', results.extensionLoaded);
console.log('[smoke-chrome] contentScript   :', results.contentScriptVersion || '(none)');
console.log('[smoke-chrome] designer        :', JSON.stringify(results.designer || null));
console.log('[smoke-chrome] executeScript   :', results.executeScript);
console.log('[smoke-chrome] offscreen       :', results.offscreen, '(headless có thể không hỗ trợ)');

const ok = results.extensionLoaded
  && !!results.contentScriptVersion
  && results.designer && results.designer.ribbon
  && results.executeScript === 'ok';
if (ok) { console.log('[smoke-chrome] PASS'); process.exit(0); }
console.error('[smoke-chrome] FAIL'); process.exit(1);
