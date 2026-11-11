#!/usr/bin/env node
// ============================================================
// PenAutoWeb — tool: smoke-chrome
// Smoke test trên CHROME/CHROMIUM THẬT: nạp extension (unpacked) rồi qua CDP
// xác nhận các đường THẬT (không thể phủ bằng DOM-stub):
//   CORE (fail nếu sai):
//     1) extension nạp được (service worker src/background.js)
//     2) content script inject (đọc window.__PenAutoWeb ở isolated world)
//     3) trang Designer (extension page) nạp đủ module graph
//     3b) trang IDE options nạp đủ tab + panel Lịch (v3.100.0)
//     3c) Recorder: content recorder.js + REC round-trip qua SW (v3.101.0)
//     4) chrome.scripting.executeScript(files)
//     5) chrome.debugger attach/sendCommand/detach  (nền tảng CDP adapter)
//   THÔNG TIN (cảnh báo, không fail): offscreen · webRequest · alarms/keep-alive
//   node tools/smoke-chrome.mjs            # headed (mặc định — test đủ hơn)
//   node tools/smoke-chrome.mjs --headless
//
// Cần Chrome/Chromium cho phép `--load-extension` (Chrome for Testing /
// Playwright Chromium / Chromium). Đặt $CHROME_PATH nếu cần.
// KHÔNG nằm trong verify/CI (phụ thuộc trình duyệt cục bộ).
// ============================================================
import { spawn, execFileSync } from 'node:child_process';
import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = 9333;
const HEADLESS = process.argv.includes('--headless');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const cands = [];
  const pw = path.join(os.homedir(), 'AppData', 'Local', 'ms-playwright');
  try { for (const d of fs.readdirSync(pw)) if (d.startsWith('chromium-')) cands.push(path.join(pw, d, 'chrome-win64', 'chrome.exe')); } catch {}
  cands.push(
    'C:\\Program Files\\Google\\Chrome for Testing\\chrome.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/chromium', '/usr/bin/google-chrome'
  );
  return cands.find((p) => fs.existsSync(p)) || null;
}

const CHROME = findChrome();
if (!CHROME) { console.log('[smoke-chrome] SKIP — không tìm thấy Chrome/Chromium (đặt $CHROME_PATH).'); process.exit(0); }
console.log('[smoke-chrome] Chrome:', CHROME, HEADLESS ? '(headless)' : '(headed)');

const srv = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><html><body><h1>hello</h1><button id="btn1">Go</button><input id="inp1" type="text"></body></html>'); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const webPort = srv.address().port;
const base = `http://127.0.0.1:${webPort}`;

const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'paw-smoke-'));
const flags = [
  `--load-extension=${ROOT}`, `--disable-extensions-except=${ROOT}`,
  `--user-data-dir=${udd}`, `--remote-debugging-port=${PORT}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu',
  '--disable-features=DisableLoadExtensionCommandLineSwitch',
  '--window-size=1000,700',
];
if (HEADLESS) flags.push('--headless=new');
if (process.env.CI) flags.push('--no-sandbox', '--disable-dev-shm-usage');
flags.push(base + '/');
const proc = spawn(CHROME, flags, { stdio: 'ignore' });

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
async function evalSW(s, expression) {
  const r = await s.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  return r && r.result && (r.result.value !== undefined ? r.result.value : (r.result.description || 'undefined'));
}

const R = {};
try {
  for (let i = 0; i < 60; i++) { try { await getJson(`http://127.0.0.1:${PORT}/json/version`); break; } catch { await sleep(250); } }
  let targets = [];
  for (let i = 0; i < 25; i++) { targets = await getJson(`http://127.0.0.1:${PORT}/json/list`); if (targets.some((t) => String(t.url).includes('/src/background.js'))) break; await sleep(300); }
  const sw = targets.find((t) => String(t.url).includes('/src/background.js'));
  const extId = sw ? sw.url.split('/')[2] : null;
  R.extensionLoaded = !!extId;

  // content script (isolated world)
  // URL duy nhất — Chrome khởi động với `${base}/` làm tab đầu nên
  // tab /json/new trùng URL nếu không thêm path riêng (recorder cần
  // map chính xác target CDP ↔ chrome tab).
  const pg = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${base}/smoke-${Date.now()}`, { method: 'PUT' })).json();
  await sleep(1500);
  {
    const s = await connect(pg.webSocketDebuggerUrl);
    const ctxs = []; s.on('Runtime.executionContextCreated', (p) => ctxs.push(p.context));
    await s.send('Runtime.enable'); await sleep(800);
    const iso = ctxs.find((c) => String(c.origin || '').startsWith('chrome-extension://'));
    if (iso) {
      const r = await s.send('Runtime.evaluate', { expression: 'window.__PenAutoWeb && window.__PenAutoWeb.version', contextId: iso.id, returnByValue: true });
      R.contentScriptVersion = r && r.result && r.result.value;
      const rec = await s.send('Runtime.evaluate', { expression: `JSON.stringify({ rec: !!(window.__PenAutoWeb && window.__PenAutoWeb.recorder), fp: (window.__PenAutoWeb && window.__PenAutoWeb.recorder) ? window.__PenAutoWeb.recorder.fingerprint(document.getElementById('btn1')) : null })`, contextId: iso.id, returnByValue: true });
      R.recorder = rec && rec.result && JSON.parse(rec.result.value);
      // ⭐ v3.108 — stop() flush input đang debounce (Dừng ngay sau khi gõ)
      const flush = await s.send('Runtime.evaluate', { expression: `(() => {
        const NS = window.__PenAutoWeb;
        NS.recorder.start();
        const el = document.getElementById('inp1');
        el.value = 'flushtest';
        el.dispatchEvent(new Event('input', { bubbles: true }));
        const r = NS.recorder.stop();
        return JSON.stringify(r);
      })()`, contextId: iso.id, returnByValue: true });
      R.recFlush = flush && flush.result && JSON.parse(flush.result.value);
    }
    s.close();
  }

  // designer extension page
  let designerWsUrl = null;
  if (extId) {
    const created = await (await fetch(`http://127.0.0.1:${PORT}/json/new?chrome-extension://${extId}/src/ui/designer.html`, { method: 'PUT' })).json();
    designerWsUrl = created.webSocketDebuggerUrl;
    await sleep(1600);
    const s = await connect(created.webSocketDebuggerUrl); await s.send('Runtime.enable');
    const r = await s.send('Runtime.evaluate', { expression: 'JSON.stringify({ ribbon: !!document.querySelector(".ribbon"), hasRec: !!document.getElementById("btnRec"), ver: window.__PAW_DESIGNER_VERSION || null })', returnByValue: true });
    R.designer = r && r.result && JSON.parse(r.result.value);
    s.close();
  }

  // options (IDE) extension page — 6 tab gồm Lịch (v3.100.0)
  if (extId) {
    const created = await (await fetch(`http://127.0.0.1:${PORT}/json/new?chrome-extension://${extId}/src/ui/options.html`, { method: 'PUT' })).json();
    await sleep(1600);
    const s = await connect(created.webSocketDebuggerUrl); await s.send('Runtime.enable');
    const r = await s.send('Runtime.evaluate', { expression: `JSON.stringify({ tabs: document.querySelectorAll('.tab-btn').length, hasSched: !!document.querySelector('[data-panel="schedule"]'), hasSchedForm: !!document.getElementById('schedForm') })`, returnByValue: true });
    R.options = r && r.result && JSON.parse(r.result.value);
    s.close();
  }

  // Sheet IDE — Conditional Formatting phải VẼ được trong trình duyệt thật
  // (kiểm tra DOM, không chỉ logic): data bar = gradient, icon set = <svg>.
  if (extId) {
    const created = await (await fetch(`http://127.0.0.1:${PORT}/json/new?chrome-extension://${extId}/src/ui/sheet.html`, { method: 'PUT' })).json();
    await sleep(2000);
    const s = await connect(created.webSocketDebuggerUrl); await s.send('Runtime.enable');
    const probe = `(async () => {
      try {
        const core = await import('/src/ui/sheet.core.js');
        const view = await import('/src/ui/sheet.render.js');
        const wbm = await import('/src/core/table/workbook.js');
        const sparse = await import('/src/core/table/sparse.js');
        const wb = core.state.workbook;
        if (!wb) return JSON.stringify({ err: 'chưa có workbook' });
        const sh = wbm.getActiveSheet(wb);
        if (!sh) return JSON.stringify({ err: 'chưa có sheet' });
        sparse.setCellAt(sh.cells, 0, 0, 1);
        sparse.setCellAt(sh.cells, 1, 0, 5);
        sparse.setCellAt(sh.cells, 2, 0, 9);
        sh.conditionalFormats = [];
        wbm.addConditionalFormat(sh, { range: 'A1:A3', cond: { type: 'dataBar', color: '#638ec6' }, style: {} });
        wbm.addConditionalFormat(sh, { range: 'A1:A3', cond: { type: 'iconSet', set: '3Arrows' }, style: {} }, { atTop: true });
        view.render();
        await new Promise((r) => setTimeout(r, 400));
        const cells = Array.from(document.querySelectorAll('.cell'));
        // ⭐ v3.110.1 — render khi đang sửa ô KHÔNG được nổ (blur do gỡ input
        // từng kích hoạt commit/render lồng nhau → NotFoundError trong removeChild).
        const edit = await import('/src/ui/sheet.edit.js');
        core.state.selection.anchor = { r: 0, c: 0 };
        core.state.selection.focus = { r: 0, c: 0 };
        core.state.editing = null;
        edit.beginEdit(0, 0);
        const focusedEditor = document.activeElement === document.querySelector('.cell.editing input');
        let crash = null;
        try { view.render(); } catch (e) { crash = String((e && e.message) || e); }
        const editorKept = !!document.querySelector('.cell.editing input');
        return JSON.stringify({
          cells: cells.length,
          grad: cells.some((c) => /linear-gradient/.test(c.getAttribute('style') || '')),
          icon: !!document.querySelector('.cell .cf-icon svg'),
          focusedEditor,
          editorBlurRender: crash ? ('FAIL:' + crash) : 'ok',
          editorKept
        });
      } catch (e) { return JSON.stringify({ err: String((e && e.message) || e) }); }
    })()`;
    const r = await s.send('Runtime.evaluate', { expression: probe, awaitPromise: true, returnByValue: true });
    R.sheetCF = r && r.result && JSON.parse(r.result.value);
    s.close();
  }

  // SW-driven capability checks
  if (sw) {
    const s = await connect(sw.webSocketDebuggerUrl); await s.send('Runtime.enable');
    R.executeScript = await evalSW(s, `(async () => {
      const tabs = await chrome.tabs.query({}); const t = tabs.find(x => x.url && x.url.startsWith('http://127.0.0.1:'));
      if (!t) return 'no tab';
      try { await chrome.scripting.executeScript({ target: { tabId: t.id, frameIds: [0] }, files: ['src/content/namespace.js','src/content/selector.js','src/content/actions.js','src/content/bootstrap.js','src/content/recorder.js'] }); return 'ok'; }
      catch (e) { return 'FAIL: ' + e.message; }
    })()`);

    // ⭐ v3.101.0 — RECORDER round-trip: start → click+input trên page → state → stop
    try {
      const tabId = await evalSW(s, `(async () => { const tabs = await chrome.tabs.query({}); const t = tabs.find(x => x.url === ${JSON.stringify(pg.url)}); return t ? t.id : -1; })()`);
      const d = await connect(designerWsUrl); await d.send('Runtime.enable');
      const sendFromDesigner = async (payload) => {
        const r = await d.send('Runtime.evaluate', {
          expression: `chrome.runtime.sendMessage(${JSON.stringify(payload)})`,
          awaitPromise: true, returnByValue: true
        });
        return r && r.result && r.result.value;
      };
      const startR = await sendFromDesigner({ type: 'paw.rec.start', tabId });
      await sleep(250);   // nội dung ghi âm cần một lượt tin nhắn mới gắn listener
      const p = await connect(pg.webSocketDebuggerUrl); await p.send('Runtime.enable');
      await p.send('Runtime.evaluate', { expression: `document.getElementById('btn1').click(); (() => { const el = document.getElementById('inp1'); el.value = 'abc'; el.dispatchEvent(new Event('input', { bubbles: true })); })(); 'ok'`, returnByValue: true });
      p.close();
      // tab page bị ẩn => timer debounce của content script có thể bị Chrome
      // giãn nhịp, nên chờ đủ lâu trước khi hỏi trạng thái.
      await sleep(2000);
      const stateR = await sendFromDesigner({ type: 'paw.rec.state' });
      const stopR = await sendFromDesigner({ type: 'paw.rec.stop' });
      await sendFromDesigner({ type: 'paw.rec.clear' });
      d.close();
      const events = stopR && stopR.ok ? stopR.events : [];
      const kinds = events.map((e) => e.kind).join(',');
      const clickOk = events.some((e) => e.kind === 'click' && e.fp && e.fp.id === 'btn1');
      const inputOk = events.some((e) => e.kind === 'input' && e.value === 'abc');
      R.recRoundtrip = startR && startR.ok && stateR && stateR.ok && stateR.session
        ? (clickOk && inputOk ? 'ok' : 'events mismatch: ' + kinds)
        : 'FAIL: start=' + JSON.stringify(startR) + ' state=' + JSON.stringify(stateR);
    } catch (e) {
      R.recRoundtrip = 'FAIL: ' + e.message;
    }

    R.debugger = await evalSW(s, `(async () => {
      const tabs = await chrome.tabs.query({}); const t = tabs.find(x => x.url && x.url.startsWith('http://127.0.0.1:'));
      if (!t) return 'no tab';
      try {
        await chrome.debugger.attach({ tabId: t.id }, '1.3');
        const r = await chrome.debugger.sendCommand({ tabId: t.id }, 'Runtime.evaluate', { expression: '1+1', returnByValue: true });
        await chrome.debugger.detach({ tabId: t.id });
        return 'ok: ' + (r && r.result && r.result.value);
      } catch (e) { return 'FAIL: ' + e.message; }
    })()`);

    R.offscreen = await evalSW(s, `(async () => {
      try { if (await chrome.offscreen.hasDocument()) await chrome.offscreen.closeDocument();
        await chrome.offscreen.createDocument({ url: 'src/platform/chrome/offscreen.html', reasons: ['BLOBS'], justification: 'smoke' });
        const ok = await chrome.offscreen.hasDocument(); await chrome.offscreen.closeDocument(); return 'ok: ' + ok;
      } catch (e) { return 'FAIL: ' + e.message; }
    })()`);

    R.webRequest = await evalSW(s, `new Promise((resolve) => {
      let done = false;
      const h = (d) => { if (!done && d.url && d.url.startsWith('http://127.0.0.1:')) { done = true; try { chrome.webRequest.onCompleted.removeListener(h); } catch {} resolve('ok'); } };
      try { chrome.webRequest.onCompleted.addListener(h, { urls: ['<all_urls>'] }); } catch (e) { resolve('FAIL: ' + e.message); return; }
      fetch('${base}/req').catch(() => {});
      setTimeout(() => { if (!done) { try { chrome.webRequest.onCompleted.removeListener(h); } catch {} resolve('timeout'); } }, 2500);
    })`);

    R.alarms = await evalSW(s, `(async () => { try { const a = await chrome.alarms.getAll(); return 'ok: ' + a.length + ' alarm(s)'; } catch (e) { return 'FAIL: ' + e.message; } })()`);
    s.close();
  }

  // reload SW to test service-worker restart resilience
  if (sw) {
    try { await fetch(`http://127.0.0.1:${PORT}/json/close/${sw.id}`); } catch {}
    await sleep(1000);
    let t2 = await getJson(`http://127.0.0.1:${PORT}/json/list`);
    for (let i = 0; i < 15 && !t2.some((t) => String(t.url).includes('/src/background.js')); i++) { await sleep(400); try { await fetch(`http://127.0.0.1:${PORT}/json/new?chrome-extension://${extId}/src/ui/designer.html`, { method: 'PUT' }); } catch {} t2 = await getJson(`http://127.0.0.1:${PORT}/json/list`); }
    R.swRestart = t2.some((t) => String(t.url).includes('/src/background.js'));

    // ⭐ v3.108 — REC_START không tabId sau SW restart:
    // Designer là tab active + SW vừa ngủ lại → phải fallback về tab web
    // đã dùng gần nhất, KHÔNG được ném tabs.get(null).
    try {
      const sw2 = t2.find((t) => String(t.url).includes('/src/background.js'));
      const s2 = await connect(sw2.webSocketDebuggerUrl); await s2.send('Runtime.enable');
      const ids = await evalSW(s2, `(async () => {
        const tabs = await chrome.tabs.query({});
        const web = tabs.find(t => t.url === ${JSON.stringify(pg.url)});
        const dz = tabs.find(t => t.url && t.url.includes('designer.html'));
        if (web) await chrome.tabs.update(web.id, { active: true });
        if (dz) await chrome.tabs.update(dz.id, { active: true });
        return JSON.stringify({ web: web ? web.id : -1, designer: dz ? dz.id : -1 });
      })()`);
      s2.close();
      const parsed = JSON.parse(ids || '{}');
      // SW ngủ lần nữa trong lúc Designer đang active
      try { await fetch(`http://127.0.0.1:${PORT}/json/close/${sw2.id}`); } catch {}
      await sleep(900);
      const d2 = await connect(designerWsUrl); await d2.send('Runtime.enable');
      const start2 = await evalSW(d2, `chrome.runtime.sendMessage({ type: 'paw.rec.start' })`);
      await sleep(300);
      const st2 = await evalSW(d2, `chrome.runtime.sendMessage({ type: 'paw.rec.state' })`);
      await evalSW(d2, `chrome.runtime.sendMessage({ type: 'paw.rec.clear' })`);
      d2.close();
      R.recFallback = start2 && start2.ok && st2 && st2.ok && st2.session && st2.session.tabId === parsed.web
        ? 'ok'
        : 'FAIL: start=' + JSON.stringify(start2) + ' state=' + JSON.stringify(st2) + ' web=' + parsed.web;
    } catch (e) {
      R.recFallback = 'FAIL: ' + e.message;
    }
  }
} finally {
  try { execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {}
  try { proc.kill(); } catch {}
  srv.close();
  try { fs.rmSync(udd, { recursive: true, force: true }); } catch {}
}

console.log('[smoke-chrome] extensionLoaded :', R.extensionLoaded);
console.log('[smoke-chrome] contentScript   :', R.contentScriptVersion || '(none)');
console.log('[smoke-chrome] recorder        :', JSON.stringify(R.recorder || null));
console.log('[smoke-chrome] recFlush        :', JSON.stringify(R.recFlush || null));
console.log('[smoke-chrome] recRoundtrip    :', R.recRoundtrip);
console.log('[smoke-chrome] designer        :', JSON.stringify(R.designer || null));
console.log('[smoke-chrome] options (IDE)   :', JSON.stringify(R.options || null));
console.log('[smoke-chrome] sheet CF (DOM)  :', JSON.stringify(R.sheetCF || null));
console.log('[smoke-chrome] executeScript   :', R.executeScript);
console.log('[smoke-chrome] debugger (CDP)  :', R.debugger);
console.log('[smoke-chrome] offscreen       :', R.offscreen, '(thông tin)');
console.log('[smoke-chrome] webRequest      :', R.webRequest, '(thông tin)');
console.log('[smoke-chrome] alarms          :', R.alarms, '(thông tin)');
console.log('[smoke-chrome] swRestart       :', R.swRestart, '(thông tin)');
console.log('[smoke-chrome] recFallback     :', R.recFallback);

const coreOk = R.extensionLoaded
  && !!R.contentScriptVersion
  && R.recorder && R.recorder.rec && R.recorder.fp && R.recorder.fp.id === 'btn1'
  && R.recFlush && R.recFlush.recording === false
  && Array.isArray(R.recFlush.flushed)
  && R.recFlush.flushed.some((e) => e.kind === 'input' && e.value === 'flushtest')
  && R.recRoundtrip === 'ok'
  && R.recFallback === 'ok'
  && R.designer && R.designer.ribbon && R.designer.hasRec
  && R.options && R.options.tabs >= 6 && R.options.hasSched && R.options.hasSchedForm
  && R.sheetCF && R.sheetCF.grad && R.sheetCF.icon
  && R.sheetCF.editorBlurRender === 'ok' && R.sheetCF.editorKept
  && R.executeScript === 'ok'
  && typeof R.debugger === 'string' && R.debugger.startsWith('ok');
if (coreOk) { console.log('[smoke-chrome] PASS (core)'); process.exit(0); }
console.error('[smoke-chrome] FAIL (core)');
process.exit(1);
